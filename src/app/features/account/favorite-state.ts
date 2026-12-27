import { computed, effect, inject, Injectable, signal } from '@angular/core';
import { finalize, Subscription } from 'rxjs';
import { apiError } from '../../core/api/api-error';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { AuthService } from '../../core/auth/auth.service';
import { Feedback } from '../../core/feedback/feedback.service';
import { AccountMarketApi } from './account-market-api';

type FavoriteStatus = boolean | 'error';

@Injectable({ providedIn: 'root' })
export class FavoriteState {
  private readonly auth = inject(AuthService);
  private readonly permissions = inject(AuthPermissions);
  private readonly api = inject(AccountMarketApi);
  private readonly feedback = inject(Feedback);
  private readonly account = computed(() =>
    this.permissions.has('listing_favorites') && !this.auth.pending()
      ? (this.auth.user()?.id ?? null)
      : null,
  );
  private owner: number | null = null;
  private generation = 0;
  private readonly known = signal(new Map<number, FavoriteStatus>());
  private readonly writes = signal(new Set<number>());
  private readonly queued = new Set<number>();
  private readonly inFlight = new Set<number>();
  private readonly revision = signal(0);
  readonly version = this.revision.asReadonly();
  private timeout: ReturnType<typeof setTimeout> | undefined;
  private reads: Subscription | undefined;
  private mutations = new Subscription();

  constructor() {
    effect(() => this.syncAccount(this.account()));
  }

  status(id: number): FavoriteStatus | null {
    return this.account() !== null && this.account() === this.owner
      ? (this.known().get(id) ?? null)
      : null;
  }

  pending(id: number) {
    return this.account() !== null && this.account() === this.owner && this.writes().has(id);
  }

  lookup(id: number) {
    this.syncAccount(this.account());
    if (
      this.owner === null ||
      !Number.isSafeInteger(id) ||
      id < 1 ||
      this.known().has(id) ||
      this.inFlight.has(id) ||
      this.queued.has(id)
    )
      return;
    this.queued.add(id);
    this.schedule();
  }

  retry(id: number) {
    const values = new Map(this.known());
    values.delete(id);
    this.known.set(values);
    this.lookup(id);
  }

  set(id: number, saved: boolean) {
    this.syncAccount(this.account());
    if (this.owner === null || this.pending(id)) return;
    const generation = this.generation;
    this.writes.update((items) => new Set([...items, id]));
    this.mutations.add(
      this.api
        .setFavorite(id, saved)
        .pipe(
          finalize(() => {
            if (generation !== this.generation) return;
            this.writes.update((items) => new Set([...items].filter((item) => item !== id)));
          }),
        )
        .subscribe({
          next: () => {
            if (generation !== this.generation || this.owner !== this.account()) return;
            this.setKnown([[id, saved]]);
            this.revision.update((value) => value + 1);
            this.feedback.show(saved ? 'favoriteSaved' : 'favoriteRemoved', 'success');
          },
          error: (error) => {
            if (generation !== this.generation || this.owner !== this.account()) return;
            this.retry(id);
            this.feedback.show(apiError(error), 'error');
          },
        }),
    );
  }

  private syncAccount(account: number | null) {
    if (account === this.owner) return;
    this.owner = account;
    this.generation++;
    this.reads?.unsubscribe();
    this.reads = undefined;
    this.mutations.unsubscribe();
    this.mutations = new Subscription();
    clearTimeout(this.timeout);
    this.timeout = undefined;
    this.queued.clear();
    this.inFlight.clear();
    this.known.set(new Map());
    this.writes.set(new Set());
  }

  private schedule() {
    if (this.timeout !== undefined || this.inFlight.size || !this.queued.size) return;
    this.timeout = setTimeout(() => {
      this.timeout = undefined;
      this.flush();
    }, 25);
  }

  private flush() {
    if (this.owner === null || this.owner !== this.account()) return;
    const ids = [...this.queued].slice(0, 50);
    const generation = this.generation;
    const version = this.revision();
    for (const id of ids) {
      this.queued.delete(id);
      this.inFlight.add(id);
    }
    this.reads = this.api
      .favoriteStatus(ids)
      .pipe(
        finalize(() => {
          if (this.generation !== generation) return;
          for (const id of ids) this.inFlight.delete(id);
          this.schedule();
        }),
      )
      .subscribe({
        next: (saved) => {
          if (generation !== this.generation || this.owner !== this.account()) return;
          if (version !== this.revision()) {
            ids.filter((id) => !this.known().has(id)).forEach((id) => this.queued.add(id));
            return;
          }
          this.setKnown(
            ids.filter((id) => !this.writes().has(id)).map((id) => [id, saved.includes(id)]),
          );
        },
        error: () => {
          if (generation !== this.generation || this.owner !== this.account()) return;
          this.setKnown(ids.filter((id) => !this.known().has(id)).map((id) => [id, 'error']));
        },
      });
  }

  private setKnown(entries: readonly (readonly [number, FavoriteStatus])[]) {
    this.known.update((values) => {
      const next = new Map(values);
      for (const [id, value] of entries) {
        next.delete(id);
        next.set(id, value);
      }
      while (next.size > 200) {
        const oldest = next.keys().next();
        if (oldest.done) break;
        next.delete(oldest.value);
      }
      return next;
    });
  }
}

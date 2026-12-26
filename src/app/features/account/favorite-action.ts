import { Component, computed, DestroyRef, effect, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { apiError } from '../../core/api/api-error';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { AuthService } from '../../core/auth/auth.service';
import { Feedback } from '../../core/feedback/feedback.service';
import { Locale } from '../../core/locale';
import { AccountMarketApi } from './account-market-api';

@Component({
  selector: 'app-favorite-action',
  imports: [RouterLink],
  template: `
    @if (permissions.has('listing_favorites')) {
      <button
        type="button"
        class="button secondary favorite"
        [attr.aria-label]="locale.t(saved() ? 'remove' : 'save') + ' · ' + title()"
        [attr.aria-pressed]="saved()"
        [disabled]="pending()"
        (click)="toggle()"
      >
        <i
          class="pi"
          [class.pi-heart]="!saved()"
          [class.pi-heart-fill]="saved()"
          aria-hidden="true"
        ></i>
      </button>
    } @else if (auth.state().kind === 'guest') {
      <a
        routerLink="/auth/login"
        class="button secondary favorite"
        [attr.aria-label]="locale.t('login') + ' · ' + locale.t('save')"
      >
        <i class="pi pi-heart" aria-hidden="true"></i>
      </a>
    }
  `,
  styles: `
    .favorite {
      min-inline-size: 44px;
      padding-inline: 0.6rem;
    }
    [aria-pressed='true'] {
      color: var(--primary-hover);
      background: var(--mist);
    }
  `,
})
export class FavoriteAction {
  readonly listingId = input.required<number>();
  readonly title = input.required<string>();
  protected readonly permissions = inject(AuthPermissions);
  protected readonly auth = inject(AuthService);
  protected readonly locale = inject(Locale);
  private readonly api = inject(AccountMarketApi);
  private readonly feedback = inject(Feedback);
  private readonly destroy = inject(DestroyRef);
  private readonly change = signal<{ user: number; listing: number; saved: boolean } | null>(null);
  protected readonly pending = signal(false);
  private readonly account = computed(() => this.auth.user()?.id);
  protected readonly saved = computed(() => {
    const value = this.change();
    return value?.user === this.auth.user()?.id && value?.listing === this.listingId()
      ? value.saved
      : null;
  });

  constructor() {
    effect(() => {
      this.account();
      this.change.set(null);
    });
  }

  protected toggle() {
    const user = this.auth.user()?.id;
    if (user === undefined || !this.permissions.has('listing_favorites') || this.pending()) return;
    const listing = this.listingId();
    const saved = !this.saved();
    this.pending.set(true);
    this.api
      .setFavorite(listing, saved)
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.pending.set(false)),
      )
      .subscribe({
        next: () => {
          if (this.auth.user()?.id !== user) return;
          this.change.set({ listing, user, saved });
          this.feedback.show(saved ? 'favoriteSaved' : 'favoriteRemoved', 'success');
        },
        error: (error) => this.feedback.show(apiError(error), 'error'),
      });
  }
}

import { computed, inject, Injectable, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { distinctUntilChanged, map, of, switchMap } from 'rxjs';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { AuthService } from '../../core/auth/auth.service';
import { readState } from '../public/read-state';
import { SeekerApi } from './seeker-api';

@Injectable({ providedIn: 'root' })
export class PreferencesStore {
  private readonly auth = inject(AuthService);
  private readonly permissions = inject(AuthPermissions);
  private readonly api = inject(SeekerApi);
  private readonly revision = signal(0);
  readonly account = computed(() =>
    this.permissions.has('seeker_workspace') && !this.auth.pending()
      ? (this.auth.user()?.id ?? null)
      : null,
  );
  private readonly query = computed(() => ({ account: this.account(), revision: this.revision() }));
  private readonly response = toSignal(
    toObservable(this.query).pipe(
      distinctUntilChanged((a, b) => a.account === b.account && a.revision === b.revision),
      switchMap(({ account }) =>
        account === null
          ? of(null)
          : readState(this.api.preferences()).pipe(map((state) => ({ account, state }))),
      ),
    ),
  );
  readonly state = computed(() => {
    const result = this.response();
    return result?.account === this.account() ? result.state : null;
  });
  readonly profiles = computed(() => {
    const state = this.state();
    return state?.kind === 'ready' ? state.value : [];
  });
  readonly active = computed(() => this.profiles().filter((entry) => entry.is_active));
  readonly defaultProfile = computed(() => this.active().find((entry) => entry.is_default));

  reload() {
    this.revision.update((value) => value + 1);
  }
}

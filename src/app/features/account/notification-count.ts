import { computed, inject, Injectable, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { catchError, combineLatest, filter, map, of, startWith, switchMap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { AccountMarketApi } from './account-market-api';

@Injectable({ providedIn: 'root' })
export class NotificationCount {
  private readonly auth = inject(AuthService);
  private readonly api = inject(AccountMarketApi);
  private readonly router = inject(Router);
  private readonly revision = signal(0);
  private readonly account = computed(() =>
    this.auth.marketplaceEligible() && !this.auth.pending() ? (this.auth.user()?.id ?? null) : null,
  );
  private readonly response = toSignal(
    combineLatest([
      toObservable(this.account),
      toObservable(this.revision),
      this.router.events.pipe(
        filter((event) => event instanceof NavigationEnd),
        startWith(null),
      ),
    ]).pipe(
      switchMap(([account]) =>
        account === null
          ? of(null)
          : this.api.unreadNotifications().pipe(
              map((count) => ({ account, count })),
              catchError(() => of(null)),
            ),
      ),
    ),
  );
  readonly unread = computed(() => {
    const response = this.response();
    return response?.account === this.account() ? response.count : null;
  });
  reload() {
    this.revision.update((value) => value + 1);
  }
}

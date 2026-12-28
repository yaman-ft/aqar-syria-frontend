import { DOCUMENT } from '@angular/common';
import { computed, inject, Injectable, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import {
  catchError,
  distinctUntilChanged,
  filter,
  fromEvent,
  map,
  merge,
  of,
  startWith,
  switchMap,
  timer,
  withLatestFrom,
} from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { AccountMarketApi } from './account-market-api';

@Injectable({ providedIn: 'root' })
export class NotificationCount {
  private readonly auth = inject(AuthService);
  private readonly api = inject(AccountMarketApi);
  private readonly router = inject(Router);
  private readonly revision = signal(0);
  private readonly revisions = toObservable(this.revision);
  private readonly document = inject(DOCUMENT);
  private readonly account = computed(() =>
    this.auth.marketplaceEligible() && !this.auth.pending()
      ? `${this.auth.user()?.id ?? ''}:${this.auth.context()?.organization.id ?? ''}`
      : null,
  );
  private readonly response = toSignal(
    toObservable(this.account).pipe(
      distinctUntilChanged(),
      switchMap((account) => {
        if (account === null) return of(null);
        const visible = fromEvent(this.document, 'visibilitychange').pipe(
          startWith(null),
          map(() => !this.document.hidden),
        );
        return merge(
          timer(0, 45_000),
          this.revisions,
          this.router.events.pipe(filter((event) => event instanceof NavigationEnd)),
          fromEvent(this.document, 'visibilitychange'),
          fromEvent(this.document.defaultView ?? this.document, 'focus'),
        ).pipe(
          withLatestFrom(visible),
          filter(([, isVisible]) => isVisible),
          switchMap(() =>
            this.api.unreadNotifications().pipe(
              map((count) => ({ account, count })),
              catchError(() => of(null)),
            ),
          ),
        );
      }),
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

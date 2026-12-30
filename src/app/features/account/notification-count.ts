import { DOCUMENT } from '@angular/common';
import { computed, inject, Injectable, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import {
  catchError,
  distinctUntilChanged,
  exhaustMap,
  filter,
  forkJoin,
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
import { Feedback } from '../../core/feedback/feedback.service';
import { Locale } from '../../core/locale';
import { AccountMarketApi } from './account-market-api';
import { NotificationEntry } from './account-market-api';

@Injectable({ providedIn: 'root' })
export class NotificationCount {
  private readonly auth = inject(AuthService);
  private readonly api = inject(AccountMarketApi);
  private readonly feedback = inject(Feedback);
  private readonly router = inject(Router);
  private readonly revision = signal(0);
  private readonly revisions = toObservable(this.revision);
  private readonly contactRevision = signal(0);
  private readonly highestByAccount = new Map<string, number>();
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
          exhaustMap(() =>
            forkJoin({
              count: this.api.unreadNotifications(),
              page: this.api.notifications(1),
            }).pipe(
              map(({ count, page }) => {
                this.handleIncoming(account, page.data);
                return { account, count };
              }),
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
  readonly contactChanges = this.contactRevision.asReadonly();

  reload() {
    this.revision.update((value) => value + 1);
  }

  refreshContactRequests() {
    this.contactRevision.update((value) => value + 1);
    this.reload();
  }

  private handleIncoming(account: string, entries: readonly NotificationEntry[]) {
    const newest = entries.reduce((max, entry) => Math.max(max, entry.id), 0);
    const previous = this.highestByAccount.get(account);
    if (previous === undefined) {
      this.highestByAccount.set(account, newest);
      return;
    }
    if (newest <= previous) return;

    const incoming = entries
      .filter((entry) => entry.id > previous && !entry.read_at && this.incomingContact(entry))
      .sort((a, b) => a.id - b.id);
    for (const entry of incoming) {
      this.feedback.show(this.incomingMessage(entry), 'info', `notification:${entry.id}`);
    }
    if (incoming.some((entry) => entry.type === 'contact'))
      this.contactRevision.update((value) => value + 1);
    this.highestByAccount.set(account, newest);
  }

  private incomingContact(entry: NotificationEntry) {
    return (
      entry.type === 'contact' &&
      ['created', 'approved', 'rejected', 'revoked'].includes(entry.transition ?? '')
    );
  }

  private incomingMessage(entry: NotificationEntry): Parameters<Locale['t']>[0] {
    switch (entry.transition) {
      case 'created':
        return 'contactRequestReceived';
      case 'approved':
        return 'contactRequestApproved';
      case 'rejected':
        return 'contactRequestRejected';
      default:
        return 'contactRequestRevoked';
    }
  }
}

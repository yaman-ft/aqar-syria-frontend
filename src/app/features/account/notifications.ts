import { RouterLink } from '@angular/router';
import { Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { finalize, of, switchMap } from 'rxjs';
import { apiError } from '../../core/api/api-error';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { AuthService } from '../../core/auth/auth.service';
import { Feedback } from '../../core/feedback/feedback.service';
import { Locale } from '../../core/locale';
import { LoadingIndicator } from '../../shared/loading-indicator';
import { RequestFeedback } from '../../shared/request-feedback';
import { readState } from '../public/read-state';
import { AccountMarketApi } from './account-market-api';
import { NotificationCount } from './notification-count';

type Message = Parameters<Locale['t']>[0];
const categories: ReadonlyMap<string, Message> = new Map([
  ['contact', 'notificationContact'],
  ['verification', 'notificationVerification'],
  ['report', 'notificationReport'],
  ['listing', 'notificationListing'],
  ['listing_renewal', 'notificationRenewal'],
  ['listing_reminder', 'notificationReminder'],
  ['organization_application', 'notificationOrganization'],
]);
const transitions: ReadonlyMap<string, Message> = new Map([
  ['created', 'notificationCreated'],
  ['contacted', 'contactStatusContacted'],
  ['closed', 'contactStatusClosed'],
  ['approved', 'notificationApproved'],
  ['rejected', 'notificationRejected'],
  ['suspended', 'notificationSuspended'],
  ['expired', 'notificationExpired'],
  ['verified', 'notificationVerified'],
  ['revoked', 'notificationRevoked'],
  ['resolved', 'notificationResolved'],
  ['dismissed', 'notificationDismissed'],
  ['early', 'notificationEarly'],
  ['late', 'notificationLate'],
]);

@Component({
  selector: 'app-account-notifications',
  imports: [LoadingIndicator, RequestFeedback, RouterLink],
  template: `
    @if (compact()) {
      <div class="flex flex-wrap justify-between gap-2 mb-3">
        <h2 class="text-xl">{{ locale.t('notifications') }}</h2>
        <a class="text-link" routerLink="/account/notifications">{{ locale.t('viewAll') }}</a>
      </div>
    } @else {
      <h1 class="text-3xl mb-5">{{ locale.t('notifications') }}</h1>
    }
    @let result = state();
    @if (auth.marketplaceEligible()) {
      @if (result?.kind === 'ready') {
        @if (!compact() && result.value.data.length) {
          <button
            type="button"
            class="button secondary mb-3"
            [disabled]="pending()"
            (click)="mark()"
          >
            {{ locale.t('markAllRead') }}
          </button>
        }
        <ul class="grid gap-2">
          @for (
            item of compact() ? result.value.data.slice(0, 3) : result.value.data;
            track item.id
          ) {
            <li class="card flex flex-wrap items-center justify-between gap-3">
              <div>
                <p>
                  <i class="pi" [class]="icon(item.type)" aria-hidden="true"></i>
                  <strong
                    ><bdi>{{
                      item.type === 'contact' && item.transition === 'created'
                        ? locale.t('newContactNotification')
                        : label(item.type)
                    }}</bdi></strong
                  >
                </p>
                @if (description(item.transition); as message) {
                  <p>{{ message }}</p>
                }
                @if (item.listing_title) {
                  <p class="muted">
                    <bdi>{{ item.listing_title }}</bdi>
                  </p>
                }
                @if (
                  destinationFor(
                    item.type,
                    item.transition,
                    item.contact_request_id ?? item.personal_contact_request_id,
                    item.authorized_destination
                  );
                  as destination
                ) {
                  <a class="text-link block" [routerLink]="destination.route">{{
                    locale.t(destination.label)
                  }}</a>
                }
                <time class="muted" [attr.datetime]="item.created_at">{{
                  relativeTime(item.created_at)
                }}</time>
              </div>
              @if (!compact() && !item.read_at) {
                <button
                  type="button"
                  class="button secondary"
                  [disabled]="pending()"
                  (click)="mark(item.id)"
                >
                  {{ locale.t('markRead') }}
                </button>
              }
            </li>
          } @empty {
            <li class="card">{{ locale.t('noNotifications') }}</li>
          }
        </ul>
        @if (!compact() && (page() > 1 || result.value.next_page_url)) {
          <div class="mt-4 flex gap-2">
            <button
              type="button"
              class="button secondary"
              [disabled]="page() <= 1"
              (click)="page.set(page() - 1)"
            >
              {{ locale.t('prev') }}
            </button>
            <button
              type="button"
              class="button secondary"
              [disabled]="!result.value.next_page_url || page() >= 10000"
              (click)="page.set(page() + 1)"
            >
              {{ locale.t('next') }}
            </button>
          </div>
        }
      } @else if (result?.kind === 'error') {
        <app-request-feedback [message]="result.error" [canRetry]="true" (retry)="reload()" />
      } @else {
        <app-loading-indicator />
      }
    }
  `,
})
export class Notifications {
  protected readonly auth = inject(AuthService);
  protected readonly locale = inject(Locale);
  private readonly api = inject(AccountMarketApi);
  private readonly permissions = inject(AuthPermissions);
  private readonly feedback = inject(Feedback);
  private readonly destroy = inject(DestroyRef);
  private readonly count = inject(NotificationCount);
  readonly compact = input(false);
  protected readonly page = signal(1);
  protected readonly pending = signal(false);
  private readonly version = signal(0);
  private readonly query = computed(() => ({
    user: this.auth.marketplaceEligible() ? this.auth.user()?.id : null,
    page: this.page(),
    version: this.version(),
    unread: this.count.unread(),
    organization: this.auth.context()?.organization.id,
  }));
  protected readonly state = toSignal(
    toObservable(this.query).pipe(
      switchMap(({ user, page }) => (user ? readState(this.api.notifications(page)) : of(null))),
    ),
  );

  protected destinationFor(
    type: string,
    transition: string | null,
    contactId?: number | null,
    authorizedDestination?: string | null,
  ): { route: string; label: Message } | null {
    if (type === 'organization_application')
      return { route: '/account/organizations', label: 'organizationApplications' };
    if (
      type === 'contact' &&
      transition &&
      ['sent', 'approved', 'rejected', 'revoked'].includes(transition) &&
      this.permissions.has('contact_requests')
    ) {
      return {
        route:
          authorizedDestination === 'seeker_contact_request' && contactId
            ? (this.permissions.has('seeker_workspace')
                ? '/account/seeker/contact-requests/'
                : '/account/contact-requests/') + contactId
            : this.permissions.has('seeker_workspace')
              ? '/account/seeker/contact-requests'
              : '/account/contact-requests',
        label: 'openContactNotification',
      };
    }
    if (!this.permissions.has('owner_workspace')) return null;
    switch (type) {
      case 'listing':
      case 'listing_reminder':
        return { route: '/account/owner/listings', label: 'ownerListings' };
      case 'listing_renewal':
        return { route: '/account/owner/renewals', label: 'ownerRenewals' };
      case 'contact':
        return transition === 'created' || transition?.endsWith('_confirmed')
          ? contactId && Number.isSafeInteger(contactId) && contactId > 0
            ? {
                route:
                  authorizedDestination === 'advertiser_contact_request'
                    ? this.permissions.has('employee_workspace')
                      ? '/account/employee/contact-requests/' + contactId
                      : this.permissions.has('organization_workspace')
                        ? '/account/organization/contact-requests/' + contactId
                        : '/account/owner/contact-requests/' + contactId
                    : '/account/owner/contact-requests/' + contactId,
                label: 'openContactNotification',
              }
            : null
          : null;
      default:
        return null;
    }
  }

  protected label(type: string) {
    return this.locale.t(categories.get(type) ?? 'notifications');
  }
  protected icon(type: string) {
    return (
      {
        contact: 'pi-envelope',
        listing: 'pi-home',
        listing_renewal: 'pi-refresh',
        listing_reminder: 'pi-clock',
        verification: 'pi-verified',
        report: 'pi-flag',
        organization_application: 'pi-building',
      }[type] ?? 'pi-bell'
    );
  }
  protected relativeTime(iso: string) {
    const seconds = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 1000));
    const [value, unit] =
      seconds < 60
        ? [seconds, 'second']
        : seconds < 3600
          ? [Math.round(seconds / 60), 'minute']
          : seconds < 86400
            ? [Math.round(seconds / 3600), 'hour']
            : [Math.round(seconds / 86400), 'day'];
    return new Intl.RelativeTimeFormat(this.locale.current(), { numeric: 'auto' }).format(
      -value,
      unit as Intl.RelativeTimeFormatUnit,
    );
  }
  protected description(transition: string | null) {
    if (transition === 'sent') return this.locale.t('contactRequestSent');
    if (transition === 'approval_confirmed') return this.locale.t('contactApprovalConfirmed');
    if (transition === 'rejection_confirmed') return this.locale.t('contactRejectionConfirmed');
    if (transition === 'revocation_confirmed') return this.locale.t('contactRevocationConfirmed');
    if (transition === 'approved' || transition === 'rejected' || transition === 'revoked') {
      const language = this.locale.current();
      return {
        approved: language === 'ar' ? 'تمت الموافقة' : 'Approved',
        rejected: language === 'ar' ? 'تم الرفض' : 'Rejected',
        revoked: language === 'ar' ? 'تم السحب' : 'Revoked',
      }[transition];
    }
    const message = transition ? transitions.get(transition) : undefined;
    return message ? this.locale.t(message) : null;
  }

  protected reload() {
    this.version.update((value) => value + 1);
  }

  protected mark(id?: number) {
    if (!this.auth.marketplaceEligible() || this.pending()) return;
    const account = this.auth.user()?.id;
    this.pending.set(true);
    this.api
      .readNotification(id)
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.pending.set(false)),
      )
      .subscribe({
        next: () => {
          if (account !== this.auth.user()?.id) return;
          this.reload();
          this.count.reload();
        },
        error: (error) => this.feedback.show(apiError(error), 'error'),
      });
  }
}

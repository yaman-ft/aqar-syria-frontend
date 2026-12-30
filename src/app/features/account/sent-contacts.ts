import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { of, switchMap } from 'rxjs';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { AuthService } from '../../core/auth/auth.service';
import { Locale } from '../../core/locale';
import { LoadingIndicator } from '../../shared/loading-indicator';
import { RequestFeedback } from '../../shared/request-feedback';
import { readState } from '../public/read-state';
import { safeId } from '../public/search-state';
import { slugPattern } from '../public/market.models';
import { contactDecisionLabel } from '../owner/owner-labels';
import { AccountMarketApi } from './account-market-api';
import { NotificationCount } from './notification-count';

@Component({
  host: { '(window:focus)': 'reload()' },
  imports: [DatePipe, LoadingIndicator, RequestFeedback, RouterLink],
  template: `
    <h1 class="text-3xl mb-5">{{ locale.t('contactRequests') }}</h1>
    @if (permissions.has('contact_requests') && rawId) {
      @let result = detail();
      <a class="text-link block mb-4" [routerLink]="historyLink()">{{
        locale.t('contactRequests')
      }}</a>
      @if (id === null) {
        <app-request-feedback message="resourceMissing" />
      } @else if (result?.kind === 'ready') {
        <article class="card grid gap-2">
          @if (result.value.listing; as listing) {
            @if (slugPattern.test(listing.slug)) {
              <a class="text-link" [routerLink]="['/listings', listing.slug]"
                ><bdi>{{ listing.title }}</bdi></a
              >
            }
          } @else {
            <p class="muted">{{ locale.t('resourceMissing') }}</p>
          }
          <p class="font-bold">
            {{
              result.value.decision
                ? label(result.value.decision, locale.current())
                : locale.t(statuses[result.value.status])
            }}
          </p>
          @if (
            approvedWhatsApp(result.value.decision, result.value.approved_contact);
            as destination
          ) {
            <a
              class="button justify-self-start"
              [href]="destination"
              target="_blank"
              rel="noopener noreferrer"
            >
              {{ locale.current() === 'ar' ? 'فتح واتساب' : 'Open WhatsApp' }}
            </a>
          }
          <button type="button" class="text-link justify-self-start" (click)="reload()">
            {{ locale.current() === 'ar' ? 'تحديث الحالة' : 'Refresh status' }}
          </button>
          <time class="muted" [attr.datetime]="result.value.created_at">{{
            result.value.created_at | date: 'mediumDate'
          }}</time>
          <p>{{ locale.t(result.value.contact_method) }}</p>
          <p class="wrap-anywhere whitespace-pre-wrap" dir="auto">{{ result.value.message }}</p>
          @if (result.value.status_changes?.length) {
            <ul class="mt-2">
              @for (change of result.value.status_changes; track $index) {
                <li>
                  {{ locale.t(statuses[change.to_status]) }} ·
                  <time [attr.datetime]="change.created_at">{{
                    change.created_at | date: 'mediumDate'
                  }}</time>
                </li>
              }
            </ul>
          }
        </article>
      } @else if (result?.kind === 'error') {
        <app-request-feedback [message]="result.error" [canRetry]="true" (retry)="reload()" />
      } @else {
        <app-loading-indicator />
      }
    } @else if (permissions.has('contact_requests')) {
      @let result = state();
      @if (result?.kind === 'ready') {
        <ul class="grid gap-3">
          @for (item of result.value.data; track item.id) {
            <li class="card">
              @if (item.listing; as listing) {
                <p class="font-bold">
                  <bdi>{{ listing.title }}</bdi>
                </p>
              }
              <p class="font-bold">
                {{
                  item.decision
                    ? label(item.decision, locale.current())
                    : locale.t(statuses[item.status])
                }}
              </p>
              <time class="muted" [attr.datetime]="item.created_at">{{
                item.created_at | date: 'mediumDate'
              }}</time>
              <p class="mt-2 wrap-anywhere whitespace-pre-wrap" dir="auto">{{ item.message }}</p>
              <a class="text-link" [routerLink]="[historyLink(), item.id]">{{
                locale.t('details')
              }}</a>
            </li>
          } @empty {
            <li class="card">{{ locale.t('noContactRequests') }}</li>
          }
        </ul>
        @if (page() > 1 || result.value.links.next) {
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
              [disabled]="!result.value.links.next || page() >= 10000"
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
export class SentContacts {
  protected readonly label = contactDecisionLabel;
  protected readonly approvedWhatsApp = approvedWhatsApp;
  protected readonly permissions = inject(AuthPermissions);
  protected readonly locale = inject(Locale);
  private readonly auth = inject(AuthService);
  private readonly api = inject(AccountMarketApi);
  private readonly notifications = inject(NotificationCount);
  protected readonly rawId = inject(ActivatedRoute).snapshot.paramMap.get('id');
  protected readonly id = this.rawId && safeId(this.rawId) ? Number(this.rawId) : null;
  protected readonly slugPattern = slugPattern;
  protected readonly historyLink = computed(() =>
    this.permissions.has('seeker_workspace')
      ? '/account/seeker/contact-requests'
      : '/account/contact-requests',
  );
  protected readonly page = signal(1);
  private readonly version = signal(0);
  protected readonly statuses = {
    new: 'contactStatusNew',
    contacted: 'contactStatusContacted',
    closed: 'contactStatusClosed',
  } as const;
  private readonly query = computed(() => ({
    user: this.permissions.has('contact_requests') ? this.auth.user()?.id : null,
    page: this.page(),
    version: this.version(),
    contacts: this.notifications.contactChanges(),
  }));
  protected readonly state = toSignal(
    toObservable(this.query).pipe(
      switchMap(({ user, page }) =>
        user && !this.rawId ? readState(this.api.sentContacts(page)) : of(null),
      ),
    ),
  );
  protected readonly detail = toSignal(
    toObservable(this.query).pipe(
      switchMap(({ user }) =>
        user && this.id ? readState(this.api.sentContact(this.id)) : of(null),
      ),
    ),
  );

  protected reload() {
    this.version.update((version) => version + 1);
  }
}

export function approvedWhatsApp(
  decision: string | null | undefined,
  contact?: { channel: string; url: string },
) {
  return decision === 'approved' &&
    contact?.channel === 'whatsapp' &&
    /^https:\/\/wa\.me\/[1-9]\d{7,14}$/.test(contact.url)
    ? contact.url
    : null;
}

import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { of, switchMap } from 'rxjs';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { AuthService } from '../../core/auth/auth.service';
import { Locale } from '../../core/locale';
import { LoadingIndicator } from '../../shared/loading-indicator';
import { RequestFeedback } from '../../shared/request-feedback';
import { readState } from '../public/read-state';
import { AccountMarketApi } from './account-market-api';

@Component({
  imports: [DatePipe, LoadingIndicator, RequestFeedback],
  template: `
    <h1 class="text-3xl mb-5">{{ locale.t('contactRequests') }}</h1>
    @if (permissions.has('contact_requests')) {
      @let result = state();
      @if (result?.kind === 'ready') {
        <ul class="grid gap-3">
          @for (item of result.value.data; track item.id) {
            <li class="card">
              <p class="font-bold">{{ locale.t(statuses[item.status]) }}</p>
              <time class="muted" [attr.datetime]="item.created_at">{{
                item.created_at | date: 'mediumDate'
              }}</time>
              <p class="mt-2 wrap-anywhere whitespace-pre-wrap" dir="auto">{{ item.message }}</p>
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
  protected readonly permissions = inject(AuthPermissions);
  protected readonly locale = inject(Locale);
  private readonly auth = inject(AuthService);
  private readonly api = inject(AccountMarketApi);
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
  }));
  protected readonly state = toSignal(
    toObservable(this.query).pipe(
      switchMap(({ user, page }) => (user ? readState(this.api.sentContacts(page)) : of(null))),
    ),
  );

  protected reload() {
    this.version.update((version) => version + 1);
  }
}

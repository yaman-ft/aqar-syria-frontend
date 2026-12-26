import { DatePipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { finalize, of, switchMap } from 'rxjs';
import { apiError } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { Feedback } from '../../core/feedback/feedback.service';
import { Locale } from '../../core/locale';
import { LoadingIndicator } from '../../shared/loading-indicator';
import { RequestFeedback } from '../../shared/request-feedback';
import { readState } from '../public/read-state';
import { AccountMarketApi } from './account-market-api';

@Component({
  imports: [DatePipe, LoadingIndicator, RequestFeedback],
  template: `
    <h1 class="text-3xl mb-5">{{ locale.t('notifications') }}</h1>
    @let result = state();
    @if (auth.marketplaceEligible()) {
      @if (result?.kind === 'ready') {
        @if (result.value.data.length) {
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
          @for (item of result.value.data; track item.id) {
            <li class="card flex flex-wrap items-center justify-between gap-3">
              <div>
                <p>
                  <strong
                    ><bdi>{{ label(item.type) }}</bdi></strong
                  >
                </p>
                <time class="muted" [attr.datetime]="item.created_at">{{
                  item.created_at | date: 'mediumDate'
                }}</time>
              </div>
              @if (!item.read_at) {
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
        @if (page() > 1 || result.value.next_page_url) {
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
  private readonly feedback = inject(Feedback);
  private readonly destroy = inject(DestroyRef);
  protected readonly page = signal(1);
  protected readonly pending = signal(false);
  private readonly version = signal(0);
  private readonly query = computed(() => ({
    user: this.auth.marketplaceEligible() ? this.auth.user()?.id : null,
    page: this.page(),
    version: this.version(),
  }));
  protected readonly state = toSignal(
    toObservable(this.query).pipe(
      switchMap(({ user, page }) => (user ? readState(this.api.notifications(page)) : of(null))),
    ),
  );

  protected label(type: string) {
    return type.replaceAll(/[_.]/g, ' ');
  }

  protected reload() {
    this.version.update((value) => value + 1);
  }

  protected mark(id?: number) {
    if (!this.auth.marketplaceEligible() || this.pending()) return;
    this.pending.set(true);
    this.api
      .readNotification(id)
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.pending.set(false)),
      )
      .subscribe({
        next: () => this.reload(),
        error: (error) => this.feedback.show(apiError(error), 'error'),
      });
  }
}

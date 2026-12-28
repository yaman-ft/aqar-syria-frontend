import { Location } from '@angular/common';
import { Component, DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { apiError } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { Locale } from '../../core/locale';
import { MarketHeader } from '../../layouts/market-header';
import { OrganizationApi } from './organization-api';

const responsePath = '/organization-invitations/respond';

@Injectable({ providedIn: 'root' })
class InvitationContinuation {
  private token: string | null = null;
  private expiresAt = 0;

  remember(token: string) {
    this.token = token;
    this.expiresAt = Date.now() + 10 * 60_000;
  }

  take() {
    const token = Date.now() < this.expiresAt ? this.token : null;
    this.token = null;
    return token;
  }
}

@Component({
  imports: [MarketHeader, RouterLink],
  template: `
    <app-market-header />
    <main id="main-content" class="market-container section">
      <section class="card grid gap-3 max-w-lg mx-auto">
        <h1 class="text-3xl">{{ tr('دعوة للانضمام إلى مؤسسة', 'Organization invitation') }}</h1>
        @if (auth.pending()) {
          <p role="status">{{ locale.t('loading') }}</p>
        } @else if (done(); as decision) {
          <p role="status">
            {{
              decision === 'accept'
                ? tr('تم قبول الدعوة.', 'Invitation accepted.')
                : tr('تم رفض الدعوة.', 'Invitation declined.')
            }}
          </p>
          <a class="text-link" routerLink="/account">{{ locale.t('organizationWorkspace') }}</a>
        } @else if (!hasToken()) {
          <p>
            {{
              tr(
                'افتح رابط الدعوة الأصلي من البريد الإلكتروني.',
                'Open the original invitation link from your email.'
              )
            }}
          </p>
        } @else if (auth.state().kind === 'guest') {
          <a
            class="button"
            routerLink="/auth/login"
            [queryParams]="{ returnUrl: path }"
            (click)="continueAfterLogin()"
            >{{ locale.t('login') }}</a
          >
        } @else if (auth.state().kind === 'unverified') {
          <p>
            {{
              tr(
                'أكّد بريدك الإلكتروني ثم افتح رابط الدعوة مرة أخرى.',
                'Verify your email, then reopen the invitation link.'
              )
            }}
          </p>
          <a class="text-link" routerLink="/auth/verify-email">{{
            locale.t('verifyEmailTitle')
          }}</a>
        } @else if (auth.marketplaceEligible()) {
          <p>
            {{
              tr(
                'استخدم الحساب المرتبط بعنوان البريد الذي وصلت إليه الدعوة.',
                'Use the account associated with the invited email address.'
              )
            }}
          </p>
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              class="button"
              [disabled]="busy() || uncertain()"
              (click)="respond('accept')"
            >
              {{ tr('قبول الدعوة', 'Accept invitation') }}
            </button>
            <button
              type="button"
              class="button secondary"
              [disabled]="busy() || uncertain()"
              (click)="respond('reject')"
            >
              {{ tr('رفض الدعوة', 'Decline invitation') }}
            </button>
          </div>
          @if (uncertain()) {
            <p>
              {{
                tr(
                  'تحقق من مساحة عملك قبل إعادة المحاولة.',
                  'Check your workspace before retrying.'
                )
              }}
            </p>
            <a class="text-link" routerLink="/account">{{ locale.t('organizationWorkspace') }}</a>
          }
        } @else {
          <p role="alert">
            {{ locale.t(auth.state().kind === 'forbidden' ? 'forbidden' : 'sessionUnavailable') }}
          </p>
        }
        @if (error(); as issue) {
          <p role="alert">{{ locale.t(issue) }}</p>
        }
      </section>
    </main>
  `,
})
export class InvitationResponse {
  protected readonly path = responsePath;
  protected readonly auth = inject(AuthService);
  protected readonly locale = inject(Locale);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly api = inject(OrganizationApi);
  private readonly destroy = inject(DestroyRef);
  private readonly continuation = inject(InvitationContinuation);
  private token: string | null = null;
  protected readonly hasToken = signal(false);
  protected readonly busy = signal(false);
  protected readonly uncertain = signal(false);
  protected readonly done = signal<'accept' | 'reject' | null>(null);
  protected readonly error = signal<ReturnType<typeof apiError> | null>(null);

  constructor() {
    this.route.fragment.pipe(takeUntilDestroyed(this.destroy)).subscribe((fragment) => {
      const match = /^token=([a-f0-9]{64})$/.exec(fragment ?? '');
      this.token = match?.[1] ?? this.continuation.take();
      this.hasToken.set(Boolean(this.token));
      if (fragment) this.location.replaceState(responsePath);
    });
    this.auth.refresh().pipe(takeUntilDestroyed(this.destroy)).subscribe();
    this.destroy.onDestroy(() => {
      this.token = null;
    });
  }

  protected continueAfterLogin() {
    if (this.token) this.continuation.remember(this.token);
  }

  protected respond(action: 'accept' | 'reject') {
    if (!this.token || !this.auth.marketplaceEligible() || this.busy() || this.uncertain()) return;
    this.busy.set(true);
    this.error.set(null);
    const user = this.auth.user()?.id;
    this.api
      .respond(action, this.token)
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: () => {
          this.token = null;
          this.done.set(action);
          if (user === this.auth.user()?.id)
            this.auth.refresh().pipe(takeUntilDestroyed(this.destroy)).subscribe();
        },
        error: (error) => {
          const issue = apiError(error);
          this.error.set(issue);
          this.uncertain.set(
            issue === 'network' || issue === 'serverError' || issue === 'unavailable',
          );
        },
      });
  }

  protected tr(ar: string, en: string) {
    return this.locale.current() === 'ar' ? ar : en;
  }
}

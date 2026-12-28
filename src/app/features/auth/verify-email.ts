import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { finalize, switchMap } from 'rxjs';
import { ApiService } from '../../core/api/api.service';
import { apiError } from '../../core/api/api-error';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { AuthService } from '../../core/auth/auth.service';
import { Locale } from '../../core/locale';

@Component({
  template: `
    <main id="main-content" class="market-container section">
      <section class="card grid gap-4 mx-auto max-w-lg">
        <h1 class="text-3xl">{{ locale.t('verifyEmailTitle') }}</h1>
        <p>
          {{ locale.t('verifyEmailIntro') }} <bdi>{{ auth.user()?.email }}</bdi>
        </p>
        <div class="flex flex-wrap gap-2">
          <button type="button" class="button" [disabled]="busy()" (click)="resend()">
            {{ locale.t('resendVerification') }}
          </button>
          <button type="button" class="button secondary" [disabled]="busy()" (click)="refresh()">
            {{ locale.t('checkVerification') }}
          </button>
          <button type="button" class="button secondary" [disabled]="busy()" (click)="logout()">
            {{ locale.t('logout') }}
          </button>
        </div>
        @if (busy()) {
          <p role="status">{{ locale.t('loading') }}</p>
        }
        @if (message(); as key) {
          <p role="status">{{ locale.t(key) }}</p>
        }
      </section>
    </main>
  `,
})
export class VerifyEmail {
  protected readonly locale = inject(Locale);
  protected readonly auth = inject(AuthService);
  private readonly permissions = inject(AuthPermissions);
  private readonly router = inject(Router);
  private readonly api = inject(ApiService);
  private readonly destroy = inject(DestroyRef);
  protected readonly busy = signal(false);
  protected readonly message = signal<Parameters<Locale['t']>[0] | null>(null);

  protected resend() {
    this.busy.set(true);
    this.message.set(null);
    this.api
      .csrf()
      .pipe(
        switchMap(() => this.api.resendVerification()),
        takeUntilDestroyed(this.destroy),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: () => this.message.set('verificationQueued'),
        error: (error) => this.message.set(apiError(error)),
      });
  }
  protected refresh() {
    this.busy.set(true);
    this.message.set(null);
    this.auth
      .refresh()
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.busy.set(false)),
      )
      .subscribe((user) => {
        if (this.auth.marketplaceEligible())
          void this.router.navigateByUrl(this.permissions.landing(), { replaceUrl: true });
        else if (user) this.message.set('verificationPending');
        else
          this.message.set(
            this.auth.state().kind === 'guest'
              ? 'guest'
              : this.auth.state().kind === 'forbidden'
                ? 'forbidden'
                : 'sessionUnavailable',
          );
      });
  }
  protected logout() {
    this.busy.set(true);
    this.auth
      .logout()
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: () => window.location.replace('/'),
        error: (error) => this.message.set(apiError(error)),
      });
  }
}

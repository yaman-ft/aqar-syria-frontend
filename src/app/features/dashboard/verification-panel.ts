import { Component, DestroyRef, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, switchMap } from 'rxjs';
import { ApiService } from '../../core/api/api.service';
import { apiError } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { Feedback } from '../../core/feedback/feedback.service';
import { Locale } from '../../core/locale';

@Component({
  selector: 'app-verification-panel',
  template: `
    @if (auth.marketplaceEligible()) {
      <p class="text-link">{{ locale.t('verificationDone') }}</p>
    } @else {
      <section class="grid gap-3 rounded-xl bg-[var(--mist)] p-4">
        <h2 class="text-lg">{{ locale.t('verificationPending') }}</h2>
        <p>{{ locale.t('verify') }}</p>
        <p class="muted">{{ locale.t('signupVerificationHelp') }}</p>
        <button
          type="button"
          class="button secondary justify-self-start"
          [disabled]="sending()"
          (click)="send()"
        >
          {{ locale.t(sending() ? 'loading' : 'resendVerification') }}
        </button>
        <button type="button" class="text-link justify-self-start min-h-11" (click)="check.emit()">
          {{ locale.t('signupCheckVerification') }}
        </button>
      </section>
    }
  `,
})
export class VerificationPanel {
  protected readonly auth = inject(AuthService);
  protected readonly locale = inject(Locale);
  protected readonly sending = signal(false);
  readonly check = output<void>();
  private readonly feedback = inject(Feedback);
  private readonly api = inject(ApiService);
  private readonly destroy = inject(DestroyRef);

  protected send() {
    if (this.sending() || this.auth.marketplaceEligible() || !this.auth.user()) return;
    this.sending.set(true);
    this.api
      .csrf()
      .pipe(
        switchMap(() => this.api.resendVerification()),
        takeUntilDestroyed(this.destroy),
        finalize(() => this.sending.set(false)),
      )
      .subscribe({
        next: () => this.feedback.show('verificationSent', 'info'),
        error: (error) => this.feedback.show(apiError(error), 'error'),
      });
  }
}

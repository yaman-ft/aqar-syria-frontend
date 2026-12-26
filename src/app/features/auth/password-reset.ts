import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize, switchMap } from 'rxjs';
import { apiError } from '../../core/api/api-error';
import { ApiService } from '../../core/api/api.service';
import { AuthService } from '../../core/auth/auth.service';
import { Feedback } from '../../core/feedback/feedback.service';
import { Locale } from '../../core/locale';

@Component({
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="market-container section">
      <form class="card grid gap-4 mx-auto max-w-lg" [formGroup]="form" (ngSubmit)="submit()">
        <h1 class="text-3xl">{{ locale.t('forgotPassword') }}</h1>
        @if (done()) {
          <p role="status">{{ locale.t(resetting ? 'passwordResetDone' : 'passwordEmailSent') }}</p>
        } @else if (resetting && !token) {
          <p role="alert">{{ locale.t('expired') }}</p>
          <a class="text-link" routerLink="/auth/forgot-password">{{
            locale.t('forgotPassword')
          }}</a>
        } @else {
          <label class="field"
            >{{ locale.t('email')
            }}<input
              type="email"
              autocomplete="email"
              required
              formControlName="email"
              maxlength="255"
          /></label>
          @if (resetting) {
            <label class="field"
              >{{ locale.t('password')
              }}<input
                type="password"
                autocomplete="new-password"
                formControlName="password"
                required
                minlength="8"
            /></label>
            <label class="field"
              >{{ locale.t('confirmPassword')
              }}<input
                type="password"
                autocomplete="new-password"
                formControlName="password_confirmation"
                required
                minlength="8"
            /></label>
          }
          <button type="submit" class="button" [disabled]="pending()">
            {{ locale.t(pending() ? 'loading' : 'forgotPassword') }}
          </button>
        }
        <a routerLink="/auth/login" class="text-link">{{ locale.t('login') }}</a>
      </form>
    </section>
  `,
})
export class PasswordReset {
  protected readonly locale = inject(Locale);
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly feedback = inject(Feedback);
  private readonly destroy = inject(DestroyRef);
  protected readonly resetting = this.route.snapshot.routeConfig?.path !== 'forgot-password';
  protected readonly token = this.route.snapshot.queryParamMap.get('token') ?? '';
  protected readonly pending = signal(false);
  protected readonly done = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    email: [
      this.route.snapshot.queryParamMap.get('email') ?? '',
      [Validators.required, Validators.email, Validators.maxLength(255)],
    ],
    password: '',
    password_confirmation: '',
  });

  protected submit() {
    if (this.pending() || this.done()) return;
    const data = this.form.getRawValue();
    if (this.form.invalid || (this.resetting && (!this.token || data.password.length < 8))) {
      this.feedback.show('invalid', 'error');
      return;
    }
    if (this.resetting && data.password !== data.password_confirmation) {
      this.feedback.show('passwordMismatch', 'error');
      return;
    }
    this.pending.set(true);
    this.api
      .csrf()
      .pipe(
        switchMap(() =>
          this.resetting
            ? this.api.resetPassword({ ...data, token: this.token })
            : this.api.forgotPassword(data.email),
        ),
        takeUntilDestroyed(this.destroy),
        finalize(() => this.pending.set(false)),
      )
      .subscribe({
        next: () => {
          this.done.set(true);
          this.form.controls.password.reset();
          this.form.controls.password_confirmation.reset();
          if (this.resetting) {
            window.history.replaceState(window.history.state, '', window.location.pathname);
            this.auth.refresh().pipe(takeUntilDestroyed(this.destroy)).subscribe();
          }
        },
        error: (error) => this.feedback.show(apiError(error), 'error'),
      });
  }
}

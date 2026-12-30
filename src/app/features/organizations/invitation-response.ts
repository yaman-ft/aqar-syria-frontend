import { DatePipe, Location } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, switchMap } from 'rxjs';
import { apiError } from '../../core/api/api-error';
import { ApiService } from '../../core/api/api.service';
import { EmployeeInvitation } from '../../core/api/models';
import { AuthService } from '../../core/auth/auth.service';
import { Locale } from '../../core/locale';
import { MarketHeader } from '../../layouts/market-header';
import { PasswordField } from '../../shared/password-field';

const responsePath = '/organization-invitations/respond';

@Component({
  imports: [MarketHeader, RouterLink, ReactiveFormsModule, PasswordField, DatePipe],
  template: `
    <app-market-header />
    <main id="main-content" class="market-container section">
      <section class="card grid gap-4 max-w-lg mx-auto">
        <h1 class="text-3xl">{{ tr('دعوة موظف', 'Employee invitation') }}</h1>
        @if (loading()) {
          <p role="status">{{ locale.t('loading') }}</p>
        } @else if (invitation(); as invite) {
          <div class="grid gap-2">
            <p>
              <strong>{{ tr('المؤسسة', 'Organization') }}:</strong>
              {{ invite.organization.name_ar || invite.organization.name_en }}
            </p>
            <p>
              <strong>{{ locale.t('email') }}:</strong> <bdi>{{ invite.email }}</bdi>
            </p>
            <p class="muted">
              <strong>{{ tr('تنتهي في', 'Expires') }}:</strong>
              <time [dateTime]="invite.expires_at">{{ invite.expires_at | date: 'medium' }}</time>
            </p>
          </div>
          @if (registered()) {
            <p role="status">
              {{
                tr(
                  'تم إنشاء الحساب. تحقق من بريدك الإلكتروني للمتابعة.',
                  'Your account was created. Verify your email to continue.'
                )
              }}
            </p>
          } @else if (declined()) {
            <p role="status">{{ tr('تم رفض الدعوة.', 'The invitation was declined.') }}</p>
          } @else {
            <form class="grid gap-3" [formGroup]="form" (ngSubmit)="register()" novalidate>
              <label class="field"
                >{{ locale.t('firstName') }} *<input
                  formControlName="first_name"
                  autocomplete="given-name"
                  maxlength="100"
              /></label>
              <label class="field"
                >{{ locale.t('lastName') }} *<input
                  formControlName="last_name"
                  autocomplete="family-name"
                  maxlength="100"
              /></label>
              <label class="field"
                >{{ locale.t('email') }} *<input
                  [value]="invite.email"
                  readonly
                  dir="ltr"
                  autocomplete="email"
              /></label>
              <label class="field"
                >{{ locale.t('signupPhone')
                }}<input
                  formControlName="phone"
                  type="tel"
                  dir="ltr"
                  autocomplete="tel"
                  maxlength="32"
              /></label>
              <div class="field">
                <label for="employee-password">{{ locale.t('password') }} *</label
                ><app-password-field
                  fieldId="employee-password"
                  [control]="form.controls.password"
                />
              </div>
              <div class="field">
                <label for="employee-confirm">{{ locale.t('confirmPassword') }} *</label
                ><app-password-field
                  fieldId="employee-confirm"
                  [control]="form.controls.password_confirmation"
                />
              </div>
              @if (error(); as issue) {
                <p role="alert">{{ locale.t(issue) }}</p>
              }
              <div class="flex flex-wrap gap-2">
                <button class="button" type="submit" [disabled]="busy()">
                  {{ locale.t(busy() ? 'loading' : 'signup') }}
                </button>
                <button
                  class="button secondary"
                  type="button"
                  [disabled]="busy()"
                  (click)="decline()"
                >
                  {{ tr('رفض الدعوة', 'Decline invitation') }}
                </button>
              </div>
            </form>
          }
        } @else {
          <p role="alert">{{ locale.t(error() ?? 'invalid') }}</p>
          <a class="text-link" routerLink="/auth/login">{{ locale.t('login') }}</a>
        }
      </section>
    </main>
  `,
})
export class InvitationResponse {
  protected readonly locale = inject(Locale);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly location = inject(Location);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly invitation = signal<EmployeeInvitation | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly registered = signal(false);
  protected readonly declined = signal(false);
  protected readonly error = signal<Parameters<Locale['t']>[0] | null>(null);
  protected readonly form = this.fb.group({
    first_name: ['', [Validators.required, Validators.maxLength(100)]],
    last_name: ['', [Validators.required, Validators.maxLength(100)]],
    phone: ['', Validators.maxLength(32)],
    password: ['', Validators.required],
    password_confirmation: ['', Validators.required],
  });
  private token: string | null = null;

  constructor() {
    this.route.fragment.pipe(takeUntilDestroyed(this.destroy)).subscribe((fragment) => {
      const match = /^token=([a-f0-9]{64})$/.exec(fragment ?? '');
      this.token = match?.[1] ?? null;
      if (fragment) this.location.replaceState(responsePath);
      if (!this.token) {
        this.loading.set(false);
        this.error.set('invalid');
        return;
      }
      this.api
        .inspectEmployeeInvitation(this.token)
        .pipe(
          takeUntilDestroyed(this.destroy),
          finalize(() => this.loading.set(false)),
        )
        .subscribe({
          next: (invitation) => this.invitation.set(invitation),
          error: (error) => this.error.set(apiError(error)),
        });
    });
  }

  protected register() {
    if (!this.token || !this.invitation() || this.busy()) return;
    this.form.markAllAsTouched();
    if (
      this.form.invalid ||
      this.form.controls.password.value !== this.form.controls.password_confirmation.value
    ) {
      this.error.set('invalid');
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.api
      .csrf()
      .pipe(
        switchMap(() =>
          this.api.registerEmployee({
            token: this.token!,
            ...this.form.getRawValue(),
            phone: this.form.controls.phone.value || null,
          }),
        ),
        switchMap(() => this.auth.refresh()),
        takeUntilDestroyed(this.destroy),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: () => {
          this.registered.set(true);
          void this.router.navigateByUrl('/auth/verify-email', { replaceUrl: true });
        },
        error: (error: unknown) =>
          this.error.set(
            error instanceof HttpErrorResponse && error.status === 409
              ? 'invitationUnavailable'
              : apiError(error),
          ),
      });
  }

  protected decline() {
    if (!this.token || this.busy()) return;
    this.busy.set(true);
    this.api
      .csrf()
      .pipe(
        switchMap(() => this.api.declineEmployeeInvitation(this.token!)),
        takeUntilDestroyed(this.destroy),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: () => this.declined.set(true),
        error: (error) => this.error.set(apiError(error)),
      });
  }

  protected tr(ar: string, en: string) {
    return this.locale.current() === 'ar' ? ar : en;
  }
}

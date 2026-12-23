import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { finalize } from 'rxjs';
import { apiError } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { Locale } from '../../core/locale';
import { ApiFeedbackComponent } from '../../shared/api-feedback.component';

@Component({
  imports: [ReactiveFormsModule, ButtonModule, ApiFeedbackComponent],
  template: `
    <section class="container grid place-items-center py-16">
      <form class="card grid w-full max-w-md gap-4" [formGroup]="form" (ngSubmit)="submit()">
        <h1 class="text-2xl font-bold">{{ locale.t('login') }}</h1>
        <label
          >{{ locale.t('email')
          }}<input formControlName="email" type="email" dir="ltr" autocomplete="username" required
        /></label>
        <label
          >{{ locale.t('password')
          }}<input
            formControlName="password"
            type="password"
            dir="ltr"
            autocomplete="current-password"
            required
        /></label>
        @if (error(); as message) {
          <app-api-feedback [message]="message" />
        }
        <button pButton type="submit" [disabled]="form.invalid || pending()">
          {{ locale.t(pending() ? 'loading' : 'login') }}
        </button>
      </form>
    </section>
  `,
})
export class LoginComponent {
  protected readonly locale = inject(Locale);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  protected readonly form = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, Validators.maxLength(255)],
    }),
    password: new FormControl('', { nonNullable: true, validators: Validators.required }),
  });
  protected readonly pending = signal(false);
  protected readonly error = signal<ReturnType<typeof apiError> | null>(null);

  protected submit() {
    if (this.form.invalid || this.pending()) return;
    this.pending.set(true);
    this.error.set(null);
    const { email, password } = this.form.getRawValue();
    this.auth
      .login(email, password)
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.pending.set(false)),
      )
      .subscribe({
        next: (user) => {
          if (user) void this.router.navigateByUrl('/dashboard');
          else this.error.set('guest');
        },
        error: (error) => this.error.set(apiError(error)),
      });
  }
}

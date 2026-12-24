import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize, switchMap } from 'rxjs';
import { ApiService, SignupRequest } from '../../core/api/api.service';
import { apiError } from '../../core/api/api-error';
import { Feedback } from '../../core/feedback/feedback.service';
import { Locale } from '../../core/locale';

@Component({
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './signup.component.html',
  styleUrl: './signup.component.css',
})
export class SignupComponent {
  protected readonly locale = inject(Locale);
  private readonly feedback = inject(Feedback);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly pending = signal(false);
  protected readonly attempted = signal(false);
  protected readonly mismatch = signal(false);
  protected readonly rejected = signal<readonly string[]>([]);
  protected readonly form = this.fb.group({
    first_name: ['', [Validators.required, Validators.maxLength(100)]],
    last_name: ['', [Validators.required, Validators.maxLength(100)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(255)]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    password_confirmation: ['', Validators.required],
    account_type: this.fb.control<SignupRequest['account_type']>('seeker'),
  });

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroy)).subscribe(() => {
      this.rejected.set([]);
      this.mismatch.set(false);
    });
  }

  protected invalid(field: keyof SignupRequest) {
    return (
      (this.attempted() && this.form.controls[field].invalid) || this.rejected().includes(field)
    );
  }

  protected submit() {
    if (this.pending()) return;
    this.attempted.set(true);
    this.rejected.set([]);
    const value = this.form.getRawValue();
    const mismatch = value.password !== value.password_confirmation;
    this.mismatch.set(mismatch);
    const first_name = value.first_name.trim();
    const last_name = value.last_name.trim();
    this.form.patchValue({ first_name, last_name }, { emitEvent: false });
    if (this.form.invalid || mismatch) {
      this.feedback.show(mismatch ? 'passwordMismatch' : 'signupFields', 'error');
      return;
    }
    this.pending.set(true);
    this.api
      .csrf()
      .pipe(
        switchMap(() => this.api.register({ ...value, first_name, last_name })),
        takeUntilDestroyed(this.destroy),
        finalize(() => this.pending.set(false)),
      )
      .subscribe({
        next: () => {
          this.feedback.show('signupDone');
          void this.router.navigateByUrl('/auth/login', { replaceUrl: true });
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 422) {
            const fields: unknown = error.error?.errors;
            if (fields && typeof fields === 'object') this.rejected.set(Object.keys(fields));
            this.feedback.show('signupFields', 'error');
          } else this.feedback.show(apiError(error), 'error');
        },
      });
  }
}

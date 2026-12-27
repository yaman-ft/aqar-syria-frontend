import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { apiError } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { Locale } from '../../core/locale';
import { Feedback } from '../../core/feedback/feedback.service';
import { BrandLogo } from '../../shared/brand-logo';
import { authorizedReturn } from '../../core/auth/return-url';

@Component({
  imports: [ReactiveFormsModule, RouterLink, BrandLogo],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
})
export class LoginComponent {
  protected readonly locale = inject(Locale);
  private readonly auth = inject(AuthService);
  private readonly permissions = inject(AuthPermissions);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroy = inject(DestroyRef);
  protected readonly form = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, Validators.maxLength(255)],
    }),
    password: new FormControl('', { nonNullable: true, validators: Validators.required }),
  });
  protected readonly pending = signal(false);
  protected readonly visible = signal(false);
  private readonly feedback = inject(Feedback);

  protected submit() {
    if (this.pending()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.feedback.show('invalid', 'error');
      return;
    }
    this.pending.set(true);
    const { email, password } = this.form.getRawValue();
    this.auth
      .login(email, password)
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.pending.set(false)),
      )
      .subscribe({
        next: (user) => {
          if (user) {
            this.feedback.show('signedIn', 'success');
            const destination = this.auth.marketplaceEligible()
              ? authorizedReturn(this.route.snapshot.queryParamMap.get('returnUrl'), (capability) =>
                  this.permissions.has(capability),
                )
              : null;
            void this.router.navigateByUrl(
              destination ??
                (this.auth.marketplaceEligible() ? '/home' : this.permissions.landing()),
            );
          } else {
            const kind = this.auth.state().kind;
            if (kind === 'unavailable' || kind === 'forbidden') {
              void this.router.navigateByUrl(
                kind === 'unavailable' ? '/service-unavailable' : '/forbidden',
              );
            } else this.feedback.show('guest', 'error');
          }
        },
        error: (error) => this.feedback.show(apiError(error), 'error'),
      });
  }
}

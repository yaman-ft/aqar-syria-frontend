import { Component, DestroyRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { AuthService } from '../../core/auth/auth.service';
import { Locale } from '../../core/locale';
import { VerificationPanel } from '../dashboard/verification-panel';

@Component({
  imports: [RouterLink, VerificationPanel],
  template: `
    <h1 class="mb-5 text-3xl">{{ locale.t('security') }}</h1>
    @if (auth.user(); as user) {
      <div class="card grid gap-4">
        <p>
          <bdi>{{ user.email }}</bdi>
        </p>
        <app-verification-panel (check)="check()" />
        <a routerLink="/auth/forgot-password" class="text-link">{{ locale.t('forgotPassword') }}</a>
      </div>
    }
  `,
})
export class AccountSecurity {
  protected readonly auth = inject(AuthService);
  protected readonly locale = inject(Locale);
  private readonly router = inject(Router);
  private readonly permissions = inject(AuthPermissions);
  private readonly destroy = inject(DestroyRef);

  protected check() {
    this.auth
      .refresh()
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe((user) => {
        if (user?.email_verified_at) void this.router.navigateByUrl(this.permissions.landing());
      });
  }
}

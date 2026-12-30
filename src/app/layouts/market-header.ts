import { Component, inject, input, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { AuthPermissions } from '../core/auth/auth-permissions';
import { Feedback } from '../core/feedback/feedback.service';
import { apiError } from '../core/api/api-error';
import { Locale } from '../core/locale';
import { ApiService } from '../core/api/api.service';
import { catchError, of, switchMap, timeout } from 'rxjs';
import { BrandLogo } from '../shared/brand-logo';
import { NotificationCount } from '../features/account/notification-count';
import { Notifications } from '../features/account/notifications';

@Component({
  selector: 'app-market-header',
  imports: [RouterLink, RouterLinkActive, BrandLogo, Notifications],
  templateUrl: './market-header.html',
  styleUrl: './market-header.css',
  host: { '[class.account-header]': 'compact()' },
})
export class MarketHeader {
  protected readonly locale = inject(Locale);
  protected readonly auth = inject(AuthService);
  protected readonly permissions = inject(AuthPermissions);
  protected readonly notificationCount = inject(NotificationCount);
  readonly compact = input(false);
  protected workspaceLinks() {
    return [
      { path: '/account/seeker', label: 'seekerWorkspace', capability: 'seeker_workspace' },
      { path: '/account/owner', label: 'ownerWorkspace', capability: 'owner_workspace' },
      {
        path: '/account/organization',
        label: 'organizationWorkspace',
        capability: 'organization_workspace',
      },
    ].filter(
      (
        link,
      ): link is {
        path: string;
        label: 'seekerWorkspace' | 'ownerWorkspace' | 'organizationWorkspace';
        capability: 'seeker_workspace' | 'owner_workspace' | 'organization_workspace';
      } =>
        this.permissions.has(
          link.capability as 'seeker_workspace' | 'owner_workspace' | 'organization_workspace',
        ),
    );
  }
  protected workspaceLabel() {
    const current = this.workspaceLinks().find((link) => this.router.url.startsWith(link.path));
    return (
      current?.label ??
      this.workspaceLinks().find((link) => link.path === this.permissions.landing())?.label ??
      (this.auth.marketplaceEligible() ? 'personalWorkspace' : 'verificationPending')
    );
  }
  readonly redirectAfterLogout = input(true);
  protected readonly expanded = signal(false);
  protected readonly switching = signal(false);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly feedback = inject(Feedback);

  protected changeLanguage() {
    if (this.switching()) return;
    if (!window.dispatchEvent(new Event('aqar:before-language-reload', { cancelable: true })))
      return;
    const next = this.locale.current() === 'ar' ? 'en' : 'ar';
    try {
      window.localStorage.setItem('aqar-language', next);
    } catch {
      return;
    }
    this.switching.set(true);
    const user = this.auth.user();
    const update =
      this.auth.marketplaceEligible() && user?.profile?.preferred_language !== next
        ? this.api.csrf().pipe(
            switchMap(() =>
              this.auth.user()?.id === user?.id
                ? this.api.updateProfile({ preferred_language: next })
                : of(null),
            ),
            timeout(2000),
            catchError(() => of(null)),
          )
        : of(null);
    update.subscribe(() => window.setTimeout(() => window.location.reload(), 120));
  }

  protected signOut() {
    this.auth.logout().subscribe({
      next: () => {
        if (this.redirectAfterLogout()) void this.router.navigateByUrl('/');
      },
      error: (error) => this.feedback.show(apiError(error), 'error'),
    });
  }
}

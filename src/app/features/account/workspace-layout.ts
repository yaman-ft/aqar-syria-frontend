import { Component, computed, DestroyRef, effect, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { apiError } from '../../core/api/api-error';
import { MarketplaceCapability } from '../../core/api/models';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { AuthService } from '../../core/auth/auth.service';
import { Feedback } from '../../core/feedback/feedback.service';
import { Locale } from '../../core/locale';
import { Seo } from '../../core/seo';
import { MarketHeader } from '../../layouts/market-header';
import { LoadingIndicator } from '../../shared/loading-indicator';
import { NotificationCount } from './notification-count';

const links = [
  { route: 'seeker', label: 'accountOverview', icon: 'pi-search', capability: 'seeker_workspace' },
  {
    route: 'seeker/recommendations',
    label: 'recommendations',
    icon: 'pi-map',
    capability: 'seeker_workspace',
  },
  {
    route: 'seeker/preferences',
    label: 'propertyPreferences',
    icon: 'pi-sliders-h',
    capability: 'seeker_workspace',
  },
  { route: 'owner', label: 'ownerWorkspace', icon: 'pi-home', capability: 'owner_workspace' },
  {
    route: 'owner/properties',
    label: 'ownerProperties',
    icon: 'pi-building',
    capability: 'owner_workspace',
  },
  {
    route: 'owner/listings',
    label: 'ownerListings',
    icon: 'pi-list',
    capability: 'owner_workspace',
  },
  {
    route: 'owner/properties/new',
    label: 'ownerAddProperty',
    icon: 'pi-plus',
    capability: 'owner_workspace',
  },
  {
    route: 'owner/verification',
    label: 'ownerVerification',
    icon: 'pi-shield',
    capability: 'owner_workspace',
  },
  {
    route: 'owner/renewals',
    label: 'ownerRenewals',
    icon: 'pi-list-check',
    capability: 'owner_workspace',
  },
  {
    route: 'owner/contact-requests',
    label: 'ownerContacts',
    icon: 'pi-envelope',
    capability: 'owner_workspace',
  },
  {
    route: 'employee',
    label: 'employeeWorkspace',
    icon: 'pi-briefcase',
    capability: 'employee_workspace',
  },
  {
    route: 'employee/properties',
    label: 'employeeAssignedProperties',
    icon: 'pi-building',
    capability: 'employee_workspace',
  },
  {
    route: 'employee/listings',
    label: 'employeeAssignedListings',
    icon: 'pi-list',
    capability: 'employee_workspace',
  },
  {
    route: 'employee/contact-requests',
    label: 'employeeContactRequests',
    icon: 'pi-envelope',
    capability: 'employee_workspace',
  },
  {
    route: 'organization',
    label: 'organizationWorkspace',
    icon: 'pi-building',
    capability: 'organization_workspace',
  },
  { route: 'organizations', label: 'organizationApplications', icon: 'pi-building' },
  { route: 'profile', label: 'profile', icon: 'pi-user' },
  {
    route: 'seeker/favorites',
    label: 'favorites',
    icon: 'pi-heart',
    capability: 'listing_favorites',
  },
  {
    route: 'seeker/contact-requests',
    label: 'contactRequests',
    icon: 'pi-envelope',
    capability: 'contact_requests',
  },
  { route: 'notifications', label: 'notifications', icon: 'pi-bell' },
  { route: 'security', label: 'security', icon: 'pi-lock', unverified: true },
] as const satisfies readonly {
  route: string;
  label: Parameters<Locale['t']>[0];
  icon: string;
  capability?: MarketplaceCapability;
  unverified?: boolean;
}[];

@Component({
  imports: [MarketHeader, RouterOutlet, RouterLink, RouterLinkActive, LoadingIndicator],
  template: `
    <app-market-header [redirectAfterLogout]="false" />
    <main
      id="main-content"
      tabindex="-1"
      class="market-container workspace"
      [class.organization-workspace]="inOrganizationWorkspace()"
    >
      @if (auth.user(); as user) {
        @if (!inOrganizationWorkspace()) {
          <aside class="card sidebar">
            <div class="identity">
              <span class="avatar" aria-hidden="true">{{
                (user.first_name || user.email).slice(0, 1).toUpperCase()
              }}</span>
              <div>
                <p dir="auto">
                  <strong>{{
                    [user.first_name, user.last_name].join(' ').trim() || user.email
                  }}</strong>
                </p>
                <p class="muted">{{ role() }}</p>
              </div>
            </div>
            <button type="button" class="button secondary mobile-menu" (click)="drawer.showModal()">
              <i class="pi pi-bars" aria-hidden="true"></i>{{ locale.t('accountMenu') }}
            </button>
            <nav class="desktop-menu" [attr.aria-label]="locale.t('accountMenu')">
              @for (link of navigation(); track link.route) {
                <a
                  [routerLink]="'/account/' + link.route"
                  routerLinkActive="current"
                  [routerLinkActiveOptions]="{
                    exact:
                      link.route === 'seeker' ||
                      link.route === 'owner' ||
                      link.route === 'owner/properties',
                  }"
                  ariaCurrentWhenActive="page"
                >
                  <i class="pi" [class]="link.icon" aria-hidden="true"></i
                  >{{ locale.t(link.label) }}
                  @if (link.route === 'notifications' && notifications.unread(); as unread) {
                    <bdi class="ms-auto text-sm font-bold">{{ unread }}</bdi>
                  }
                </a>
              }
              <button
                type="button"
                class="button secondary"
                [disabled]="!!auth.pending()"
                (click)="logout()"
              >
                {{ locale.t('logout') }}
              </button>
            </nav>
            <dialog #drawer class="card account-drawer" [attr.aria-label]="locale.t('accountMenu')">
              <button type="button" class="button secondary" (click)="drawer.close()">
                {{ locale.t('close') }}
              </button>
              <nav [attr.aria-label]="locale.t('accountMenu')">
                @for (link of navigation(); track link.route) {
                  <a
                    [routerLink]="'/account/' + link.route"
                    routerLinkActive="current"
                    [routerLinkActiveOptions]="{
                      exact:
                        link.route === 'seeker' ||
                        link.route === 'owner' ||
                        link.route === 'owner/properties',
                    }"
                    ariaCurrentWhenActive="page"
                    (click)="drawer.close()"
                  >
                    <i class="pi" [class]="link.icon" aria-hidden="true"></i
                    >{{ locale.t(link.label) }}
                    @if (link.route === 'notifications' && notifications.unread(); as unread) {
                      <bdi class="ms-auto text-sm font-bold">{{ unread }}</bdi>
                    }
                  </a>
                }
                <button
                  type="button"
                  class="button secondary"
                  [disabled]="!!auth.pending()"
                  (click)="drawer.close(); logout()"
                >
                  {{ locale.t('logout') }}
                </button>
              </nav>
            </dialog>
          </aside>
        }
      } @else {
        <app-loading-indicator />
      }
      <div class="workspace-content"><router-outlet /></div>
    </main>
  `,
  styleUrl: './workspace-layout.css',
})
export class WorkspaceLayout {
  protected readonly locale = inject(Locale);
  protected readonly auth = inject(AuthService);
  protected readonly notifications = inject(NotificationCount);
  private readonly permissions = inject(AuthPermissions);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  private readonly feedback = inject(Feedback);
  private readonly seo = inject(Seo);
  protected readonly inOrganizationWorkspace = computed(() => {
    this.router.lastSuccessfulNavigation();
    const segments = this.router.parseUrl(this.router.url).root.children['primary']?.segments;
    return segments?.[0]?.path === 'account' && segments[1]?.path === 'organization';
  });
  private readonly inOwnerWorkspace = computed(() => {
    this.router.lastSuccessfulNavigation();
    const path = this.router.parseUrl(this.router.url).root.children['primary']?.segments;
    return path?.[0]?.path === 'account' && path[1]?.path === 'owner';
  });
  protected readonly navigation = computed(() =>
    links
      .filter((link) => link.route !== 'organizations' || !this.inOwnerWorkspace())
      .filter(
        (link) =>
          link.route !== 'organizations' || this.auth.user()?.account_category === 'company',
      )
      .filter(
        (link) =>
          this.auth.user()?.account_category !== 'employee' ||
          link.route.startsWith('employee') ||
          ['profile', 'notifications', 'security'].includes(link.route),
      )
      .filter(
        (link) =>
          'unverified' in link ||
          (this.auth.marketplaceEligible() &&
            (!('capability' in link) || this.permissions.has(link.capability))),
      )
      .map((link) => {
        if (
          !this.permissions.has('seeker_workspace') &&
          (link.route === 'seeker/favorites' || link.route === 'seeker/contact-requests')
        )
          return { ...link, route: link.route.slice('seeker/'.length) };
        return link;
      }),
  );
  protected readonly role = computed(() => {
    const labels = [];
    if (this.permissions.has('organization_workspace'))
      labels.push(this.locale.t('organizationWorkspace'));
    if (this.permissions.has('owner_workspace')) labels.push(this.locale.t('ownerWorkspace'));
    if (this.permissions.has('seeker_workspace')) labels.push(this.locale.t('seekerWorkspace'));
    return labels.join(' · ') || this.locale.t('personalWorkspace');
  });

  constructor() {
    effect(() => {
      const state = this.auth.state().kind;
      if (state === 'guest') {
        window.location.replace('/');
      } else if (state === 'forbidden' || state === 'unavailable') {
        const path = state === 'forbidden' ? '/forbidden' : '/service-unavailable';
        void this.router.navigateByUrl(path, { replaceUrl: true });
      }
    });
    effect(() => {
      this.router.lastSuccessfulNavigation();
      const path = this.router.url.split('?')[0];
      const destination = links.find((link) => path === '/account/' + link.route);
      this.seo.set({
        path,
        title: this.locale.t(destination?.label ?? 'dashboard'),
        description: '',
      });
    });
  }

  protected logout() {
    this.auth
      .logout()
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: () => this.feedback.show('signedOut', 'success'),
        error: (error) => this.feedback.show(apiError(error), 'error'),
      });
  }
}

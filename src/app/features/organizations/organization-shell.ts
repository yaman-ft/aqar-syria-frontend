import { Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApiService } from '../../core/api/api.service';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { of } from 'rxjs';
import { NotificationCount } from '../account/notification-count';
import { OrganizationApi, OrganizationProfile } from './organization-api';
import { OwnerPage } from '../owner/owner-page';
import { OwnerRequestState } from '../owner/owner-request-state';

const destinations = [
  ['', 'نظرة عامة', 'Overview'],
  ['properties', 'عقارات المكتب', 'Office properties'],
  ['properties/new', 'إضافة عقار', 'Add property', 'manage'],
  ['listings', 'الإعلانات', 'Listings'],
  ['listings/new', 'إنشاء إعلان', 'Create listing', 'manage'],
  ['renewals', 'طلبات التجديد', 'Renewals', 'manage'],
  ['members', 'الموظفون', 'Employees', 'admin'],
  ['invitations', 'الدعوات', 'Invitations', 'admin'],
  ['contact-requests', 'طلبات التواصل', 'Contact requests'],
  ['verification', 'توثيق المكتب', 'Office verification', 'manage'],
  ['profile', 'إعدادات المكتب', 'Office settings', 'admin'],
] as const;

@Component({
  host: { '(window:focus)': 'refreshContext()' },
  imports: [RouterLink, RouterLinkActive, RouterOutlet, OwnerRequestState],
  template: `
    <div class="organization-layout">
      <aside class="card grid gap-3 self-start">
        @if (auth.context(); as context) {
          @if (profile()?.logo_url; as logo) {
            <img
              class="h-12 w-12 rounded object-contain"
              [src]="logo"
              alt=""
              referrerpolicy="no-referrer"
            />
          }
          <strong class="wrap-anywhere" dir="auto">{{
            name(profile() ?? context.organization)
          }}</strong>
          @if (profile(); as current) {
            <p class="muted">{{ locale.t(verificationLabels[current.verification_status]) }}</p>
          }
          <p class="muted">{{ role() }}</p>
        }
        <label class="field">
          {{ tr('المؤسسة', 'Organization') }}
          <select
            #switcher
            [disabled]="auth.contextPending()"
            [value]="auth.context()?.organization?.id ?? ''"
            (change)="select(switcher)"
          >
            <option value="" disabled>{{ tr('اختر مؤسسة', 'Select an organization') }}</option>
            @for (entry of entries(); track entry.id) {
              <option [value]="entry.id">{{ name(entry) }}</option>
            }
          </select>
        </label>
        @if (page() > 1 || directory()?.links?.next) {
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              class="button secondary"
              [disabled]="loading() || page() === 1"
              (click)="page.update(previous)"
            >
              {{ locale.t('prev') }}
            </button>
            <button
              type="button"
              class="button secondary"
              [disabled]="loading() || !directory()?.links?.next"
              (click)="page.update(next)"
            >
              {{ locale.t('next') }}
            </button>
          </div>
        }
        <app-owner-request-state
          [loading]="loading() || auth.contextPending()"
          [error]="error()"
          [fields]="fields()"
        />
        @if (auth.contextUnavailable()) {
          <button type="button" class="button secondary" (click)="refreshContext()">
            {{ locale.t('retry') }}
          </button>
        }
        @if (auth.context() && !auth.contextPending()) {
          <nav class="grid gap-1" [attr.aria-label]="locale.t('organizationWorkspace')">
            @for (link of links(); track link[0]) {
              <a
                class="rounded px-2 py-1"
                [routerLink]="url(link[0])"
                routerLinkActive="current"
                [routerLinkActiveOptions]="{ exact: true }"
                ariaCurrentWhenActive="page"
                >{{ tr(link[1], link[2]) }}</a
              >
            }
            <a class="rounded px-2 py-1 flex gap-2" routerLink="/account/notifications">
              {{ locale.t('notifications') }}
              @if (notifications.unread(); as unread) {
                <bdi class="ms-auto">{{ unread }}</bdi>
              }
            </a>
            <a class="rounded px-2 py-1" routerLink="/account/profile">{{ locale.t('profile') }}</a>
            <a class="rounded px-2 py-1" routerLink="/account/security">{{
              locale.t('security')
            }}</a>
          </nav>
        }
      </aside>
      <section class="min-w-0">
        @if (breadcrumb(); as label) {
          <nav class="mb-4 text-sm" [attr.aria-label]="tr('مسار التنقل', 'Breadcrumb')">
            <a class="text-link" routerLink="/account/organization">{{
              locale.t('organizationWorkspace')
            }}</a>
            <span aria-current="page"> / {{ tr(label[1], label[2]) }}</span>
          </nav>
        }
        @if (auth.context() || overview()) {
          <router-outlet />
        }
      </section>
    </div>
  `,
  styles: `
    .organization-layout {
      display: grid;
      gap: 1rem;
    }
    .current {
      background: var(--color-teal-50, #f0fdfa);
      color: #0f766e;
      font-weight: 700;
    }
    @media (min-width: 64rem) {
      .organization-layout {
        grid-template-columns: minmax(11rem, 0.3fr) minmax(0, 1fr);
      }
    }
  `,
})
export class OrganizationShell extends OwnerPage {
  private readonly organizations = inject(OrganizationApi);
  protected readonly notifications = inject(NotificationCount);
  private readonly profileResponse = signal<OrganizationProfile | null>(null);
  protected readonly profile = computed(() => {
    const response = this.profileResponse();
    return response?.id === this.auth.context()?.organization.id ? response : null;
  });
  protected readonly verificationLabels = {
    unverified: 'identityUnverified',
    pending_review: 'identityPending',
    verified: 'identityVerified',
    rejected: 'identityRejected',
  } as const;
  private readonly directoryApi = inject(ApiService);
  private readonly permissions = inject(AuthPermissions);
  private readonly router = inject(Router);
  protected readonly page = signal(1);
  protected readonly previous = (page: number) => page - 1;
  protected readonly next = (page: number) => page + 1;
  protected readonly directory = signal<AwaitedDirectory | null>(null);
  protected readonly entries = computed(() => {
    const current = this.auth.context()?.organization;
    const entries = this.directory()?.data ?? [];
    return current && !entries.some((entry) => entry.id === current.id)
      ? [current, ...entries]
      : entries;
  });
  protected readonly role = computed(() => {
    if (this.permissions.hasOrganizationRole('company_admin'))
      return this.locale.t('companyAdminRole');
    if (this.permissions.hasOrganizationRole('developer')) return this.locale.t('developerRole');
    return this.locale.t('employeeRole');
  });
  protected readonly links = computed(() => {
    const admin = this.permissions.hasOrganizationRole('company_admin');
    const manage = admin || this.permissions.hasOrganizationRole('developer');
    return destinations.filter(([, , , access]) =>
      access === 'admin' ? admin : access === 'manage' ? manage : true,
    );
  });
  private readonly path = computed(() => {
    this.router.lastSuccessfulNavigation();
    return (
      this.router
        .parseUrl(this.router.url)
        .root.children['primary']?.segments.slice(2)
        .map((segment) => segment.path) ?? []
    );
  });
  protected readonly overview = computed(() => this.path().length === 0);
  protected readonly breadcrumb = computed(() => {
    const path = this.path();
    return (
      this.links().find((link) => link[0] === path.join('/')) ??
      this.links().find((link) => link[0] === path[0])
    );
  });

  constructor() {
    super();
    this.watch(
      () => {
        this.directory.set(null);
        this.error.set(null);
        return this.directoryApi.organizations(this.page());
      },
      (result) => this.directory.set(result),
    );
    this.watch(
      () => {
        this.organizations.profileRevision();
        const id = this.activeScopeId();
        this.profileResponse.set(null);
        return id ? this.organizations.profile(id) : of(null);
      },
      (response) => this.profileResponse.set(response?.data ?? null),
    );
    effect(() => {
      if (this.auth.marketplaceEligible()) untracked(() => this.refreshContext());
    });
  }

  protected url(path: string) {
    return '/account/organization' + (path ? '/' + path : '');
  }

  protected refreshContext() {
    this.auth.refreshContext().pipe(takeUntilDestroyed(this.destroy)).subscribe();
  }

  protected async select(select: HTMLSelectElement) {
    const id = this.entries().find((entry) => String(entry.id) === select.value)?.id;
    const current = this.auth.context()?.organization.id;
    if (!id || id === current) return;
    select.value = String(current ?? '');
    if (
      this.router.url.split('?')[0] !== this.url('') &&
      !(await this.router.navigateByUrl(this.url('')))
    )
      return;
    if (this.auth.user()?.id !== this.account) return;
    this.auth.selectOrganization(id).pipe(takeUntilDestroyed(this.destroy)).subscribe();
  }
}

type AwaitedDirectory = import('../../core/api/models').Envelope<
  import('../../core/api/models').OrganizationSummary[]
> & {
  links: { next: string | null };
};

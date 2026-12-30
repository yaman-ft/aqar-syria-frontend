import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { of } from 'rxjs';
import { OwnerPage } from '../owner/owner-page';
import { OwnerRequestState } from '../owner/owner-request-state';
import { OrganizationApi, OrganizationDashboardData } from './organization-api';

@Component({
  imports: [RouterLink, OwnerRequestState],
  template: `
    <h1 class="text-3xl mb-4">{{ tr('نظرة عامة', 'Overview') }}</h1>
    <app-owner-request-state [loading]="loading()" [error]="error()" [fields]="fields()" />
    @if (auth.context()) {
      @if (data(); as summary) {
        @if (summary.active_employees === undefined) {
          <p class="muted mb-4">
            {{
              tr(
                'تعرض هذه اللوحة السجلات المسموح لك بالوصول إليها.',
                'This dashboard shows records you are authorized to access.'
              )
            }}
          </p>
        }
        <div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          @for (card of cards(); track card.en) {
            <article class="card grid gap-2">
              <strong class="text-3xl">{{ card.value }}</strong>
              @if (card.path) {
                <a
                  class="text-link"
                  [routerLink]="['/account/organization', card.path]"
                  [queryParams]="card.filter ? { status: card.filter } : {}"
                  >{{ tr(card.ar, card.en) }}</a
                >
              } @else {
                <p>{{ tr(card.ar, card.en) }}</p>
              }
            </article>
          }
        </div>
      }
    }
  `,
})
export class OrganizationDashboard extends OwnerPage {
  private readonly organizations = inject(OrganizationApi);
  protected readonly data = signal<OrganizationDashboardData | null>(null);
  protected readonly cards = computed(() => {
    const data = this.data();
    if (!data) return [];
    return [
      { ar: 'العقارات', en: 'Properties', value: data.total_properties, path: 'properties' },
      {
        ar: 'الإعلانات النشطة',
        en: 'Active listings',
        value: data.active_listings,
        path: 'listings',
        filter: 'published',
      },
      {
        ar: 'الإعلانات قيد المراجعة',
        en: 'Listings pending review',
        value: data.listings_by_status.pending_review,
        path: 'listings',
        filter: 'pending_review',
      },
      {
        ar: 'الإعلانات منتهية الصلاحية',
        en: 'Expired listings',
        value: data.effective_expired_listings,
        path: 'listings',
      },
      {
        ar: 'إعلانات قاربت على الانتهاء',
        en: 'Expiring listings',
        value: data.expiring_listings,
        path: 'listings',
      },
      {
        ar: 'طلبات تجديد معلقة',
        en: 'Pending renewals',
        value: data.pending_renewals,
        path: 'renewals',
        filter: 'pending',
      },
      {
        ar: 'طلبات التواصل الواردة',
        en: 'Incoming contact requests',
        value: data.incoming_contact_requests,
        path: 'contact-requests',
      },
      {
        ar: 'طلبات تواصل تنتظر الموافقة',
        en: 'Contact requests awaiting approval',
        value: data.pending_contact_approvals,
        path: 'contact-requests',
      },
      {
        ar: 'الموظفون النشطون',
        en: 'Active employees',
        value: data.active_employees,
        path: 'members',
      },
      {
        ar: 'الدعوات المعلقة',
        en: 'Pending invitations',
        value: data.pending_invitations,
        path: 'invitations',
      },
    ].filter((card) => card.value !== undefined);
  });

  constructor() {
    super();
    this.watch(
      () => {
        this.data.set(null);
        this.error.set(null);
        const id = this.auth.context()?.organization.id;
        return id ? this.organizations.dashboard(id) : of(null);
      },
      (response) => this.data.set(response?.data ?? null),
    );
  }
}

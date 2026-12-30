import type { Contact, Listing, ManagedProperty, Renewal } from '../owner/owner-api';
import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { switchMap, tap } from 'rxjs';
import { ApiService } from '../../core/api/api.service';
import { Envelope, OrganizationSummary } from '../../core/api/models';

export interface OrganizationApplicationInput {
  organization_type: 'agency' | 'developer';
  name_ar: string;
  name_en: string;
  email: string | null;
  phone: string | null;
  location_id?: string | null;
  address?: string | null;
  registration_number: string | null;
  license_number: string | null;
}

export interface OrganizationProfileFields {
  name_ar: string;
  name_en: string;
  description: string | null;
  email: string | null;
  phone: string | null;
  website_url: string | null;
  whatsapp?: string | null;
  address?: string | null;
  location_id?: string | null;
}

export interface OrganizationProfile extends OrganizationSummary {
  organization_type: OrganizationApplicationInput['organization_type'];
  verification_status: 'unverified' | 'pending_review' | 'verified' | 'rejected';
  description?: string | null;
  email?: string | null;
  phone?: string | null;
  website_url?: string | null;
  logo_url?: string | null;
  whatsapp?: string | null;
  address?: string | null;
  location_id?: string | null;
  registration_number?: string | null;
  license_number?: string | null;
}

export interface OrganizationApplication extends OrganizationSummary {
  organization_type: OrganizationApplicationInput['organization_type'];
  application_submitted_at: string;
  reviewed_at: string | null;
  rejection_reason: string | null;
}

export interface OrganizationPage<T> {
  data: T[];
  links: { next: string | null };
}

export interface Invitation {
  id: number;
  email: string;
  status: 'pending' | 'accepted' | 'rejected' | 'revoked';
  is_expired: boolean;
  expires_at: string;
}

export interface OrganizationMember {
  id: number;
  user: { first_name: string; last_name: string; email: string };
  roles: string[];
  membership_status: 'active' | 'suspended';
  joined_at: string | null;
  job_title: string | null;
}

export interface OrganizationDashboardData {
  total_properties: number;
  listings_by_status: Record<Listing['publication_status'], number>;
  active_listings: number;
  effective_expired_listings: number;
  expiring_listings: number;
  pending_renewals: number;
  incoming_contact_requests: number;
  pending_contact_approvals: number;
  active_employees?: number;
  pending_invitations?: number;
}

interface ScopedPage<T> extends OrganizationPage<T> {
  meta: { total: number };
}

@Injectable({ providedIn: 'root' })
export class OrganizationApi {
  private readonly http = inject(HttpClient);
  private readonly session = inject(ApiService);
  private readonly profileVersion = signal(0);
  readonly profileRevision = this.profileVersion.asReadonly();

  refreshProfile() {
    this.profileVersion.update((version) => version + 1);
  }
  private readonly options = {
    headers: { Accept: 'application/json' },
    transferCache: false,
  } as const;

  applications(page: number) {
    return this.http.get<OrganizationPage<OrganizationApplication>>(
      '/api/v1/organization-applications',
      {
        ...this.options,
        params: { page },
      },
    );
  }

  apply(body: OrganizationApplicationInput) {
    return this.session
      .csrf()
      .pipe(
        switchMap(() =>
          this.http.post<Envelope<OrganizationApplication>>(
            '/api/v1/organizations',
            body,
            this.options,
          ),
        ),
      );
  }

  profile(organization: number) {
    return this.http.get<Envelope<OrganizationProfile>>(
      `/api/v1/organizations/${organization}`,
      this.options,
    );
  }

  updateProfile(organization: number, body: OrganizationProfileFields) {
    return this.session.csrf().pipe(
      switchMap(() =>
        this.http.patch<Envelope<OrganizationProfile>>(
          `/api/v1/organizations/${organization}`,
          body,
          this.options,
        ),
      ),
      tap(() => this.refreshProfile()),
    );
  }

  team(organization: number, page: number) {
    return this.http.get<OrganizationPage<OrganizationMember>>(
      `/api/v1/organizations/${organization}/members`,
      {
        ...this.options,
        params: { page },
      },
    );
  }

  invitations(organization: number, page: number) {
    return this.http.get<OrganizationPage<Invitation>>(
      `/api/v1/organizations/${organization}/invitations`,
      {
        ...this.options,
        params: { page },
      },
    );
  }

  invite(organization: number, email: string) {
    return this.session
      .csrf()
      .pipe(
        switchMap(() =>
          this.http.post<Envelope<Invitation>>(
            `/api/v1/organizations/${organization}/invitations`,
            { email },
            this.options,
          ),
        ),
      );
  }

  updateMember(
    organization: number,
    member: number,
    body: {
      membership_status?: OrganizationMember['membership_status'];
      role?: 'company_admin' | 'company_employee';
    },
  ) {
    return this.session
      .csrf()
      .pipe(
        switchMap(() =>
          this.http.patch<Envelope<OrganizationMember>>(
            `/api/v1/organizations/${organization}/members/${member}`,
            body,
            this.options,
          ),
        ),
      );
  }

  dashboard(organization: number) {
    return this.http.get<Envelope<OrganizationDashboardData>>(
      `/api/v1/organizations/${organization}/dashboard`,
      this.options,
    );
  }

  properties(organization: number, page: number, status = '') {
    return this.collection<ManagedProperty>(
      organization,
      'properties',
      page,
      status ? { availability_status: status } : {},
    );
  }

  listings(organization: number, page: number, status = '') {
    return this.collection<Listing>(
      organization,
      'listings',
      page,
      status ? { publication_status: status } : {},
    );
  }

  contacts(organization: number, page: number, status = '') {
    return this.collection<Contact>(
      organization,
      'contact-requests',
      page,
      status ? { status } : {},
    );
  }

  renewals(organization: number, page: number, status = '') {
    return this.http.get<{ data: Renewal[]; next_page_url: string | null; total: number }>(
      `/api/v1/organizations/${organization}/renewals`,
      { ...this.options, params: { page, ...(status ? { status } : {}) } },
    );
  }

  private collection<T>(
    organization: number,
    collection: string,
    page: number,
    filters: Record<string, string>,
  ) {
    return this.http.get<ScopedPage<T>>(`/api/v1/organizations/${organization}/${collection}`, {
      ...this.options,
      params: { page, ...filters },
    });
  }

  assignmentHistory(listing: number, page: number) {
    return this.http.get<{
      data: {
        id: number;
        organization_member_id: number;
        assigned_at: string;
        unassigned_at: string | null;
      }[];
      next_page_url: string | null;
    }>(`/api/v1/advertiser/listings/${listing}/history/assignments`, {
      ...this.options,
      params: { page },
    });
  }

  assign(
    resource: { kind: 'properties'; id: string } | { kind: 'listings'; id: number },
    member: number,
    active: boolean,
  ) {
    return this.session
      .csrf()
      .pipe(
        switchMap(() =>
          this.http.request<void>(
            active ? 'PUT' : 'DELETE',
            `/api/v1/advertiser/${resource.kind}/${encodeURIComponent(resource.id)}/assignments/${member}`,
            this.options,
          ),
        ),
      );
  }

  respond(action: 'accept' | 'reject', token: string) {
    return this.session
      .csrf()
      .pipe(
        switchMap(() =>
          this.http.post<Envelope<Invitation>>(
            `/api/v1/invitations/${action}`,
            { token },
            this.options,
          ),
        ),
      );
  }
}

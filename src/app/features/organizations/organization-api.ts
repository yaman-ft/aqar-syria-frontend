import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { switchMap } from 'rxjs';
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
}

export interface OrganizationProfile extends OrganizationSummary {
  organization_type: OrganizationApplicationInput['organization_type'];
  verification_status: 'unverified' | 'pending_review' | 'verified' | 'rejected';
  description?: string | null;
  email?: string | null;
  phone?: string | null;
  website_url?: string | null;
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

@Injectable({ providedIn: 'root' })
export class OrganizationApi {
  private readonly http = inject(HttpClient);
  private readonly session = inject(ApiService);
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
    return this.session
      .csrf()
      .pipe(
        switchMap(() =>
          this.http.patch<Envelope<OrganizationProfile>>(
            `/api/v1/organizations/${organization}`,
            body,
            this.options,
          ),
        ),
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

  properties(organization: number, page: number) {
    return this.http.get<
      OrganizationPage<{ id: string; organization_id: number; total_area: string }>
    >('/api/v1/advertiser/properties', {
      ...this.options,
      params: { organization_id: organization, page },
    });
  }

  listings(page: number) {
    return this.http.get<
      OrganizationPage<{
        id: number;
        organization_id: number | null;
        title: string;
        publication_status: string;
      }>
    >('/api/v1/advertiser/listings', {
      ...this.options,
      params: { page },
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

import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map } from 'rxjs';
import {
  Country,
  Envelope,
  Listing,
  OrganizationContext,
  OrganizationSummary,
  EmployeeInvitation,
  ProfileUpdate,
  requireSafeIds,
  User,
} from './models';

const options = { headers: { Accept: 'application/json' }, transferCache: false } as const;

export interface SignupRequest {
  first_name: string;
  last_name: string;
  email: string;
  phone?: string | null;
  password: string;
  password_confirmation: string;
  account_type: 'seeker' | 'owner' | 'company';
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);

  csrf() {
    return this.http.get<void>('/sanctum/csrf-cookie', options);
  }
  login(email: string, password: string) {
    return this.http.post<Envelope<User>>('/api/v1/login', { email, password }, options);
  }
  register(data: SignupRequest) {
    return this.http.post<Envelope<User>>('/api/v1/register', data, {
      ...options,
      observe: 'response',
    });
  }
  logout() {
    return this.http.post('/api/v1/logout', {}, options);
  }
  resendVerification() {
    return this.http.post('/api/v1/email/verification-notification', {}, options);
  }
  me() {
    return this.http.get<Envelope<User>>('/api/v1/me', { ...options, timeout: 10000 }).pipe(
      map(({ data }) => {
        requireSafeIds(data.id);
        if (data.status !== 'active') throw new Error('Inactive account');
        return data;
      }),
    );
  }
  updateProfile(data: ProfileUpdate) {
    return this.http.patch<Envelope<User>>('/api/v1/me', data, { ...options, timeout: 10000 });
  }
  forgotPassword(email: string) {
    return this.http.post('/api/v1/forgot-password', { email }, options);
  }
  resetPassword(data: {
    email: string;
    token: string;
    password: string;
    password_confirmation: string;
  }) {
    return this.http.post('/api/v1/reset-password', data, options);
  }
  inspectEmployeeInvitation(token: string) {
    return this.http
      .post<Envelope<EmployeeInvitation>>(
        '/api/v1/employee-invitations/inspect',
        { token },
        options,
      )
      .pipe(
        map(({ data }) => {
          requireSafeIds(data.organization.id);
          return data;
        }),
      );
  }
  registerEmployee(data: {
    token: string;
    first_name: string;
    last_name: string;
    phone?: string | null;
    password: string;
    password_confirmation: string;
  }) {
    return this.http.post<{ account: Envelope<User>['data']; message: string }>(
      '/api/v1/employee-invitations/register',
      data,
      { ...options, observe: 'response' },
    );
  }
  declineEmployeeInvitation(token: string) {
    return this.http.post('/api/v1/employee-invitations/decline', { token }, options);
  }
  organizationContext() {
    return this.http
      .get<Envelope<OrganizationContext | null>>('/api/v1/me/organization-context', {
        ...options,
        timeout: 10000,
      })
      .pipe(
        map(({ data }) => {
          if (data)
            requireSafeIds(
              data.organization.id,
              data.membership.id,
              data.membership.organization_id,
              data.membership.user_id,
            );
          return data;
        }),
      );
  }

  organizations(page: number) {
    return this.http
      .get<Envelope<OrganizationSummary[]> & { links: { next: string | null } }>(
        '/api/v1/organizations',
        { ...options, params: { page } },
      )
      .pipe(
        map((response) => {
          for (const organization of response.data) requireSafeIds(organization.id);
          return response;
        }),
      );
  }

  selectOrganization(id: number | null) {
    if (id === null)
      return this.http
        .delete<void>('/api/v1/me/organization-context', options)
        .pipe(map(() => null));
    requireSafeIds(id);
    return this.http
      .post<Envelope<OrganizationContext>>(`/api/v1/organizations/${id}/switch`, {}, options)
      .pipe(
        map(({ data }) => {
          requireSafeIds(
            data.organization.id,
            data.membership.id,
            data.membership.user_id,
            data.membership.organization_id,
          );
          return data;
        }),
      );
  }
  countries() {
    return this.http.get<Envelope<readonly Country[]>>('/api/v1/countries', options).pipe(
      map(({ data }) => {
        for (const country of data) requireSafeIds(country.id);
        return data;
      }),
    );
  }
  listings() {
    return this.http.get<Envelope<readonly Listing[]>>('/api/v1/listings', options).pipe(
      map(({ data }) => {
        for (const listing of data) requireSafeIds(listing.id, listing.currency_id);
        return data;
      }),
    );
  }
}

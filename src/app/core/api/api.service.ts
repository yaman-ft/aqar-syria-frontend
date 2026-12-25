import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map } from 'rxjs';
import { Country, Envelope, Listing, OrganizationContext, requireSafeIds, User } from './models';

const options = { headers: { Accept: 'application/json' }, transferCache: false } as const;

export interface SignupRequest {
  first_name: string;
  last_name: string;
  email: string;
  phone?: string | null;
  password: string;
  password_confirmation: string;
  account_type: 'seeker' | 'owner';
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
    return this.http.get<Envelope<User>>('/api/v1/me', options).pipe(
      map(({ data }) => {
        requireSafeIds(data.id);
        if (data.status !== 'active') throw new Error('Inactive account');
        return data;
      }),
    );
  }
  organizationContext() {
    return this.http
      .get<Envelope<OrganizationContext | null>>('/api/v1/me/organization-context', options)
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

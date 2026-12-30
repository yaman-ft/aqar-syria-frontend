import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { authorizedReturn } from '../../core/auth/return-url';
import { OrganizationApi } from './organization-api';

describe('Phase 17 organization contracts', () => {
  let api: OrganizationApi;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(OrganizationApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('reads dashboard metrics without creating a session context or sending a write', () => {
    api.dashboard(17).subscribe((response) => expect(response.data.active_listings).toBe(4));
    const request = http.expectOne('/api/v1/organizations/17/dashboard');
    expect(request.request.method).toBe('GET');
    expect(request.request.transferCache).toBe(false);
    request.flush({ data: { active_listings: 4 } });
  });

  it('uses tenant-scoped listing, property and renewal pagination with server totals', () => {
    api.listings(17, 2, 'pending_review').subscribe((page) => expect(page.meta.total).toBe(24));
    http
      .expectOne('/api/v1/organizations/17/listings?page=2&publication_status=pending_review')
      .flush({ data: [], links: { next: null }, meta: { total: 24 } });
    api.properties(19, 1, 'reserved').subscribe((page) => expect(page.meta.total).toBe(3));
    http
      .expectOne('/api/v1/organizations/19/properties?page=1&availability_status=reserved')
      .flush({ data: [], links: { next: null }, meta: { total: 3 } });
    api.renewals(19, 1, 'pending').subscribe((page) => expect(page.total).toBe(1));
    http
      .expectOne('/api/v1/organizations/19/renewals?page=1&status=pending')
      .flush({ data: [], total: 1, next_page_url: null });
    http.expectNone((request) => request.url.startsWith('/api/v1/advertiser/'));
  });

  it('fetches a numbered application page and submits exactly the application fields after CSRF', () => {
    api.applications(2).subscribe();
    http
      .expectOne('/api/v1/organization-applications?page=2')
      .flush({ data: [], links: { next: null } });
    const body = {
      organization_type: 'developer',
      location_id: '53791558-eb6c-4f25-8967-92498c24e174',
      address: 'Example office address',
      name_ar: 'Example',
      name_en: 'Example',
      email: null,
      phone: null,
      registration_number: null,
      license_number: null,
    } as const;
    api.apply(body).subscribe();
    http.expectOne('/sanctum/csrf-cookie').flush(null);
    const request = http.expectOne('/api/v1/organizations');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(body);
    request.flush({ data: { id: 1 } });
  });

  it('sends invitation tokens in the protected request body and resumes only to the clean response path', () => {
    const path = '/organization-invitations/respond';
    const token = 'a'.repeat(64);
    expect(authorizedReturn(path, () => false)).toBe(path);
    expect(authorizedReturn(path + '#token=' + token, () => false)).toBeNull();
    api.respond('accept', token).subscribe();
    http.expectOne('/sanctum/csrf-cookie').flush(null);
    const request = http.expectOne('/api/v1/invitations/accept');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ token });
    request.flush({ data: { status: 'accepted' } });
  });

  it('keeps employee invitation management separate from the authenticated legacy response', () => {
    api.respond('reject', 'b'.repeat(64)).subscribe();
    http.expectOne('/sanctum/csrf-cookie').flush(null);
    http.expectOne('/api/v1/invitations/reject').flush({ data: { status: 'rejected' } });
  });

  it('keeps property and listing assignments on their distinct endpoints', () => {
    api
      .assign({ kind: 'properties', id: '53791558-eb6c-4f25-8967-92498c24e174' }, 7, true)
      .subscribe();
    http.expectOne('/sanctum/csrf-cookie').flush(null);
    const property = http.expectOne(
      '/api/v1/advertiser/properties/53791558-eb6c-4f25-8967-92498c24e174/assignments/7',
    );
    expect(property.request.method).toBe('PUT');
    property.flush(null);
    api.assign({ kind: 'listings', id: 11 }, 7, false).subscribe();
    http.expectOne('/sanctum/csrf-cookie').flush(null);
    const listing = http.expectOne('/api/v1/advertiser/listings/11/assignments/7');
    expect(listing.request.method).toBe('DELETE');
    listing.flush(null);
  });

  it('uses the selected organization and membership for updates', () => {
    api.updateMember(3, 7, { membership_status: 'suspended' }).subscribe();
    http.expectOne('/sanctum/csrf-cookie').flush(null);
    const request = http.expectOne('/api/v1/organizations/3/members/7');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ membership_status: 'suspended' });
    request.flush({ data: {} });
  });
});

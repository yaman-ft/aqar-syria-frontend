import { HttpEventType, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
} from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { MarketplaceCapability } from '../../core/api/models';
import { workspaceGuard } from '../../core/auth/auth.guard';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { AuthService } from '../../core/auth/auth.service';
import { authorizedReturn } from '../../core/auth/return-url';
import { Attribute, effectiveStatus, Listing, OwnerApi } from './owner-api';
import { attributeValidator } from './property-editor';

describe('owner workspace authorization', () => {
  it('only preserves a known owner page on sign-in for an eligible account', () => {
    const path = '/account/owner/properties/00000000-0000-0000-0000-000000000001/media';
    expect(authorizedReturn(path, (capability) => capability === 'owner_workspace')).toBe(path);
    expect(authorizedReturn(path, () => false)).toBeNull();
    expect(authorizedReturn('/account/owner/listings/12/other', () => true)).toBeNull();
  });

  it('uses verified server capabilities and preserves seeker access on a multi-role account', () => {
    const capabilities = signal<MarketplaceCapability[]>(['seeker_workspace']);
    const kind = signal('authenticated');
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: {
            marketplaceEligible: () => kind() === 'authenticated',
            state: () => ({ kind: kind() }),
            user: () => ({
              marketplace_capabilities: capabilities(),
              authorization_roles: ['property_owner'],
            }),
          },
        },
      ],
    });
    const guard = () =>
      TestBed.runInInjectionContext(() =>
        workspaceGuard('owner_workspace')(new ActivatedRouteSnapshot(), {} as RouterStateSnapshot),
      );
    const router = TestBed.inject(Router);
    expect(String(guard())).toBe(String(router.parseUrl('/forbidden')));
    capabilities.set(['seeker_workspace', 'owner_workspace']);
    expect(guard()).toBe(true);
    expect(TestBed.inject(AuthPermissions).has('seeker_workspace')).toBe(true);
    kind.set('unverified');
    expect(String(guard())).toBe(String(router.parseUrl('/auth/verify-email')));
  });
});

describe('owner API contracts', () => {
  function configure() {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    return { api: TestBed.inject(OwnerApi), http: TestBed.inject(HttpTestingController) };
  }

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('requests the bounded overview and personal property filters', () => {
    const { api, http } = configure();
    api.overview().subscribe((value) => expect(value.properties).toBe(34));
    const overview = http.expectOne('/api/v1/advertiser/personal/overview');
    expect(overview.request.transferCache).toBe(false);
    overview.flush({ data: { properties: 34 } });
    api.properties(2, { availability_status: 'available' }).subscribe();
    http
      .expectOne('/api/v1/advertiser/personal/properties?page=2&availability_status=available')
      .flush({ data: [], next_page_url: null });
  });

  it('sends decimal strings and leaves omitted collection keys out of a patch', () => {
    const { api, http } = configure();
    api
      .saveProperty({ total_area: '125.25', availability_status: 'sold' }, 'test-property')
      .subscribe();
    const update = http.expectOne('/api/v1/advertiser/properties/test-property');
    expect(update.request.method).toBe('PATCH');
    expect(update.request.body).toEqual({ total_area: '125.25', availability_status: 'sold' });
    update.flush({ data: { id: 'test-property' } });
  });

  it('uses multipart image and verification document collection keys', () => {
    const { api, http } = configure();
    const file = new File(['image'], 'photo.jpg', { type: 'image/jpeg' });
    const progress: number[] = [];
    let completed = false;
    api
      .upload('test-property', [file], (value) => progress.push(value))
      .subscribe(() => (completed = true));
    const upload = http.expectOne('/api/v1/advertiser/properties/test-property/media');
    expect(upload.request.body.getAll('images[]')).toEqual([file]);
    expect(upload.request.headers.has('Content-Type')).toBe(false);
    upload.event({ type: HttpEventType.UploadProgress, loaded: 3, total: 4 });
    expect(progress).toEqual([75]);
    expect(completed).toBe(false);
    upload.flush({ data: [] });
    expect(completed).toBe(true);
    api.submitVerification('test-property', [file]).subscribe();
    const verification = http.expectOne(
      '/api/v1/advertiser/properties/test-property/verifications',
    );
    expect(verification.request.body.getAll('documents[]')).toEqual([file]);
    verification.flush({ data: { status: 'pending_review' } });
  });

  it('uses the cover and complete-order operations and sends contact changes separately', () => {
    const { api, http } = configure();
    api.cover('prop', 'image').subscribe();
    const cover = http.expectOne('/api/v1/advertiser/properties/prop/media/image/cover');
    expect(cover.request.method).toBe('PUT');
    cover.flush({ data: { id: 'image', is_cover: true } });
    api.reorder('prop', ['last', 'first']).subscribe();
    const reorder = http.expectOne('/api/v1/advertiser/properties/prop/media/reorder');
    expect(reorder.request.method).toBe('PUT');
    expect(reorder.request.body).toEqual({ media_ids: ['last', 'first'] });
    reorder.flush({ data: [] });
    api.contactStatus(12, 'contacted').subscribe();
    const status = http.expectOne('/api/v1/advertiser/contact-requests/12/status');
    expect(status.request.body).toEqual({ status: 'contacted' });
    status.flush({ data: { status: 'contacted' } });
    api.contactNote(12, 'Private').subscribe();
    const note = http.expectOne('/api/v1/advertiser/contact-requests/12/notes');
    expect(note.request.body).toEqual({ body: 'Private' });
    note.flush({ data: { id: 12 } });
  });

  it('submits consent only with contact approval and keeps rejection independent of CRM status', () => {
    const { api, http } = configure();
    for (const decision of ['approved', 'rejected', 'revoked'] as const) {
      api.contactDecision(12, decision).subscribe();
      const request = http.expectOne('/api/v1/advertiser/contact-requests/12/decision');
      expect(request.request.method).toBe('POST');
      expect(request.request.body).toEqual(
        decision === 'approved' ? { decision, consent: true } : { decision },
      );
      request.flush({ data: { id: 12, status: 'new', decision } });
    }
  });

  it('passes a duplicate renewal conflict through without issuing another request', () => {
    const { api, http } = configure();
    api.listingAction(24, 'renew').subscribe({ error: (error) => expect(error.status).toBe(409) });
    http
      .expectOne('/api/v1/advertiser/listings/24/renew')
      .flush({}, { status: 409, statusText: 'Conflict' });
    http.expectNone('/api/v1/advertiser/listings/24/renew');
  });
});

describe('owner form and lifecycle rules', () => {
  const definition: Attribute = {
    id: 1,
    code: 'example',
    name_ar: '',
    name_en: 'Example',
    is_active: true,
    data_type: 'integer',
    unit: null,
    is_required: true,
    min_value: '0',
    max_value: '10',
    options: [],
  };

  it('distinguishes zero and false from an omitted required attribute', () => {
    const numeric = new FormControl(0, attributeValidator(definition));
    expect(numeric.valid).toBe(true);
    numeric.setValue(null);
    expect(numeric.hasError('required')).toBe(true);
    numeric.setValue(11);
    expect(numeric.hasError('max')).toBe(true);
    const boolean = new FormControl(
      false,
      attributeValidator({ ...definition, data_type: 'boolean' }),
    );
    expect(boolean.valid).toBe(true);
  });

  it('uses the inclusive expiration boundary and preserves other listing states', () => {
    const expires_at = '2026-12-27T13:00:00Z';
    const listing = { publication_status: 'published', expires_at } as Listing;
    const expires = Date.parse(expires_at);
    expect(effectiveStatus(listing, expires - 1)).toBe('published');
    expect(effectiveStatus(listing, expires)).toBe('expired');
    expect(effectiveStatus({ ...listing, publication_status: 'closed' }, expires)).toBe('closed');
  });
});

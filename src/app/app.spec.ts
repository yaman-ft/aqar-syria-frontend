import { provideHttpClient, withXsrfConfiguration } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { firstValueFrom } from 'rxjs';
import { vi } from 'vitest';
import { routes } from './app.routes';
import { ApiService } from './core/api/api.service';
import { AuthService } from './core/auth/auth.service';
import { Locale } from './core/locale';

const user = {
  id: 2,
  email: 'test@example.test',
  status: 'active',
  email_verified_at: null,
  authorization_roles: ['property_seeker'],
};

describe('Marketplace foundation', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(
          withXsrfConfiguration({ cookieName: 'XSRF-TOKEN', headerName: 'X-XSRF-TOKEN' }),
        ),
        provideHttpClientTesting(),
      ],
    });
  });
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('switches document language and direction together', () => {
    const locale = TestBed.inject(Locale);
    expect(locale.current()).toBe('ar');
    locale.toggle();
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
    locale.toggle();
    expect(document.documentElement.dir).toBe('rtl');
  });

  it('checks /me on protected navigation and redirects guests', async () => {
    const harness = await RouterTestingHarness.create();
    const navigation = harness.navigateByUrl('/dashboard');
    const http = TestBed.inject(HttpTestingController);
    const req = await vi.waitFor(() => http.expectOne('/api/v1/me'));
    expect(req.request.headers.get('Accept')).toBe('application/json');
    req.flush({}, { status: 401, statusText: 'Unauthorized' });
    await navigation;
    expect(harness.routeNativeElement?.querySelector('form')).toBeTruthy();
  });

  it('clears organization context and user after a suspended account response', async () => {
    const http = TestBed.inject(HttpTestingController);
    const auth = TestBed.inject(AuthService);
    const active = firstValueFrom(auth.refresh());
    http.expectOne('/api/v1/me').flush({
      data: { ...user, email_verified_at: '2026-12-24T00:00:00Z' },
    });
    http.expectOne('/api/v1/me/organization-context').flush({
      data: {
        organization: {
          id: 8,
          name_ar: 'مثال',
          name_en: 'Example',
          slug: 'example',
          status: 'active',
        },
        membership: {
          id: 3,
          user_id: 2,
          organization_id: 8,
          membership_status: 'active',
          roles: ['company_employee'],
        },
      },
    });
    await active;
    expect(auth.context()?.organization.id).toBe(8);

    const suspended = firstValueFrom(auth.refresh());
    http.expectOne('/api/v1/me').flush({}, { status: 403, statusText: 'Forbidden' });
    expect(await suspended).toBeNull();
    expect(auth.user()).toBeNull();
    expect(auth.context()).toBeNull();
  });

  it('bootstraps CSRF before login and sends the current cookie on a relative POST', async () => {
    const http = TestBed.inject(HttpTestingController);
    const auth = TestBed.inject(AuthService);
    const session = firstValueFrom(auth.login(user.email, 'disposable-test-only'));
    const csrf = http.expectOne('/sanctum/csrf-cookie');
    expect(csrf.request.method).toBe('GET');
    document.cookie = 'XSRF-TOKEN=unit-test%3D; path=/';
    try {
      csrf.flush(null, { status: 204, statusText: 'No Content' });
      const login = http.expectOne('/api/v1/login');
      expect(login.request.headers.get('X-XSRF-TOKEN')).toBe('unit-test=');
      login.flush({ data: user });
      http.expectOne('/api/v1/me').flush({ data: user });
      expect(await session).toEqual(user);
      expect(auth.marketplaceEligible()).toBe(false);
      http.expectNone('/api/v1/me/organization-context');
    } finally {
      document.cookie = 'XSRF-TOKEN=; Max-Age=0; path=/';
    }
  });

  it('preserves listing decimals and rejects unsafe identifiers', async () => {
    const api = TestBed.inject(ApiService);
    const http = TestBed.inject(HttpTestingController);
    const listing = {
      id: 2,
      property_id: '6216f807-cd77-407b-95fd-bbba1dd10547',
      slug: 'test',
      title: 'Test',
      price: '1000000000000.01',
      currency_id: 1,
    };
    const accepted = firstValueFrom(api.listings());
    http.expectOne('/api/v1/listings').flush({ data: [listing] });
    expect((await accepted)[0].price).toBe(listing.price);
    const rejected = firstValueFrom(api.listings());
    http
      .expectOne('/api/v1/listings')
      .flush({ data: [{ ...listing, id: Number.MAX_SAFE_INTEGER + 1 }] });
    await expect(rejected).rejects.toThrow('Unsupported numeric identifier');
  });
});

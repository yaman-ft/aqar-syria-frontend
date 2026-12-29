import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Locale } from '../../core/locale';
import { SignupComponent } from './signup.component';

@Component({ template: '' })
class VerificationStub {}

describe('Marketplace signup', () => {
  let fixture: ComponentFixture<SignupComponent>;
  let host: HTMLElement;
  let http: HttpTestingController;
  const password = ' Fixture-password-1 ';
  const register = { method: 'POST', url: '/api/v1/register' };
  const csrf = { method: 'GET', url: '/sanctum/csrf-cookie' };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'auth/verify-email', component: VerificationStub }]),
      ],
    });
    fixture = TestBed.createComponent(SignupComponent);
    host = fixture.nativeElement;
    http = TestBed.inject(HttpTestingController);
    await fixture.whenStable();
  });
  afterEach(() => http.verify());

  function submit() {
    host.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
  }

  function fill(values: Record<string, string>) {
    for (const [field, value] of Object.entries(values)) {
      const input = host.querySelector<HTMLInputElement>(
        `[name="${field}"], [formControlName="${field}"], #signup-${field === 'password_confirmation' ? 'confirm' : field}`,
      )!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
  }

  async function details(role: 'seeker' | 'owner' | 'company') {
    host
      .querySelectorAll<HTMLInputElement>('input[type="radio"]')
      [role === 'seeker' ? 0 : role === 'owner' ? 1 : 2].click();
    submit();
    await fixture.whenStable();
    fill({
      first_name: ' لينا ',
      last_name: 'Example',
      email: ' LINA@example.test ',
      password,
      password_confirmation: password,
    });
  }

  it('requires a supported role and renders three cards in both languages', async () => {
    const cards = host.querySelectorAll<HTMLInputElement>('.role-card input[type="radio"]');
    expect(cards).toHaveLength(3);
    expect(cards[2].disabled).toBe(false);
    expect(host.textContent).toContain('مكتب عقاري / شركة عقارية');
    submit();
    await fixture.whenStable();
    expect(host.textContent).toContain('يرجى اختيار نوع الحساب');
    TestBed.inject(Locale).setLanguage('en');
    await fixture.whenStable();
    expect(host.textContent).toContain('Property Seeker');
    expect(host.textContent).toContain('Property Owner');
    expect(host.textContent).toContain('Real Estate Office / Company');
    expect(host.textContent).toContain('Choose an account type');
    TestBed.inject(Locale).setLanguage('ar');
    http.expectNone(csrf);
  });

  it.each([
    ['seeker', '', null],
    ['company', '', null],
    ['owner', '+31 20 123 4567', '+31 20 123 4567'],
  ] as const)(
    'sends only the %s contract after CSRF and refreshes the new session and opens verification',
    async (role, input, phone) => {
      await details(role);
      fill({ phone: input });
      submit();
      submit();
      http.expectNone(register);
      http.expectOne(csrf).flush(null);
      const req = http.expectOne(register);
      expect(req.request.body).toEqual({
        first_name: 'لينا',
        last_name: 'Example',
        email: 'lina@example.test',
        phone,
        password,
        password_confirmation: password,
        account_type: role,
      });
      expect(req.request.headers.get('Accept')).toBe('application/json');
      submit();
      http.expectNone(csrf);
      req.flush(
        { data: { id: 1, email_verified_at: null } },
        { status: 201, statusText: 'Created' },
      );
      http.expectOne({ method: 'GET', url: '/api/v1/me' }).flush({
        data: {
          id: 1,
          status: 'active',
          email_verified_at: null,
          registration_intent: role,
          authorization_roles:
            role === 'company' ? [] : [role === 'owner' ? 'property_owner' : 'property_seeker'],
        },
      });
      await fixture.whenStable();
      expect(TestBed.inject(Router).url).toBe('/auth/verify-email');
    },
  );

  it('blocks empty names, invalid email and short or mismatched passwords', async () => {
    await details('seeker');
    fill({
      first_name: '  ',
      email: 'invalid',
      password: 'short',
      password_confirmation: 'different',
    });
    submit();
    await fixture.whenStable();
    expect(host.textContent).toContain('يرجى إدخال الاسم الأول');
    expect(host.textContent).toContain(TestBed.inject(Locale).t('emailInvalid'));
    expect(host.textContent).toContain(TestBed.inject(Locale).t('passwordLength'));
    expect(host.textContent).toContain(TestBed.inject(Locale).t('passwordMismatch'));
    http.expectNone(csrf);
  });

  it('localizes field errors and clears only the edited field', async () => {
    await details('owner');
    submit();
    http.expectOne(csrf).flush(null);
    http.expectOne(register).flush(
      {
        errors: {
          email: ['The email has already been taken.'],
          first_name: ['The first name field must be a string.'],
          password: ['Private internal text'],
        },
      },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    await fixture.whenStable();
    expect(host.textContent).toContain('البريد الإلكتروني مستخدم بالفعل');
    expect(host.textContent).not.toContain('Private internal text');
    fill({ email: 'other@example.test' });
    await fixture.whenStable();
    expect(host.querySelector('[formControlName="email"]')?.getAttribute('aria-invalid')).toBe(
      'false',
    );
    expect(host.querySelector('[name="first_name"]')?.getAttribute('aria-invalid')).toBe('true');
  });

  it('starts fresh CSRF only after the user retries a 419', async () => {
    await details('seeker');
    submit();
    http.expectOne(csrf).flush(null);
    http.expectOne(register).flush({}, { status: 419, statusText: 'Page Expired' });
    await fixture.whenStable();
    expect(host.textContent).toContain(TestBed.inject(Locale).t('signupRetrySession'));
    http.expectNone(csrf);
    submit();
    http.expectOne(csrf).flush(null);
    http.expectOne(register).flush({}, { status: 429, statusText: 'Too Many Requests' });
    await fixture.whenStable();
    expect(host.textContent).toContain(TestBed.inject(Locale).t('limited'));
  });

  it('requires HTTP 201 before showing the account-created step', async () => {
    await details('seeker');
    submit();
    http.expectOne(csrf).flush(null);
    http.expectOne(register).flush({});
    await fixture.whenStable();
    expect(host.textContent).toContain(TestBed.inject(Locale).t('signupStatusUnknown'));
    expect(host.querySelector('input[type="password"]')).not.toBeNull();
  });

  it.each([0, 500, 502, 503])('does not retry an ambiguous failure (%s)', async (status) => {
    await details('owner');
    submit();
    http.expectOne(csrf).flush(null);
    const request = http.expectOne(register);
    if (status === 0) request.error(new ProgressEvent('error'));
    else request.flush({}, { status, statusText: 'Unavailable' });
    await fixture.whenStable();
    expect(host.textContent).toContain(TestBed.inject(Locale).t('signupStatusUnknown'));
    http.expectNone(csrf);
    http.expectNone(register);
  });
});

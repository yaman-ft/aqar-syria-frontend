import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { Feedback } from '../../core/feedback/feedback.service';
import { SignupComponent } from './signup.component';

@Component({ template: '' })
class LoginStub {}

describe('Marketplace signup', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'auth/login', component: LoginStub }]),
      ],
    });
  });
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  async function fill(confirmation: string) {
    const fixture = TestBed.createComponent(SignupComponent);
    await fixture.whenStable();
    const host = fixture.nativeElement as HTMLElement;
    const values = {
      first_name: ' Lina ',
      last_name: 'Example',
      email: 'lina@example.test',
      password: 'fixture-password',
      password_confirmation: confirmation,
    };
    for (const [field, value] of Object.entries(values)) {
      const input = host.querySelector<HTMLInputElement>(`[formControlName="${field}"]`)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    host.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
  }

  it('blocks mismatched passwords without sending a registration request', async () => {
    await fill('different-password');
    TestBed.inject(HttpTestingController).expectNone('/sanctum/csrf-cookie');
    expect(TestBed.inject(Feedback).notices()[0].message).toBe('passwordMismatch');
  });

  it('gets CSRF, registers once, and directs the user to login after confirmation', async () => {
    await fill('fixture-password');
    const http = TestBed.inject(HttpTestingController);
    http.expectOne({ method: 'GET', url: '/sanctum/csrf-cookie' }).flush(null);
    const registration = http.expectOne({ method: 'POST', url: '/api/v1/register' });
    expect(registration.request.body).toEqual({
      first_name: 'Lina',
      last_name: 'Example',
      email: 'lina@example.test',
      password: 'fixture-password',
      password_confirmation: 'fixture-password',
      account_type: 'seeker',
    });
    registration.flush({ data: { id: 1 } }, { status: 201, statusText: 'Created' });
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/auth/login'));
    expect(TestBed.inject(Feedback).notices()[0].message).toBe('signupDone');
  });
});

import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import type { User } from '../api/models';
import { AuthPermissions } from './auth-permissions';
import { AuthService } from './auth.service';

describe('company account routing', () => {
  function permissions(overrides: Partial<User>, verified = true) {
    const user: User = {
      id: 1,
      first_name: 'Applicant',
      last_name: 'Example',
      email: 'applicant@example.test',
      status: 'active',
      email_verified_at: verified ? '2026-12-29T00:00:00Z' : null,
      authorization_roles: [],
      account_category: 'company',
      registration_intent: 'company',
      available_workspaces: ['company_onboarding'],
      organization_application: null,
      account_capabilities: {
        manage_profile: true,
        submit_organization_application: true,
        view_organization_applications: true,
        manage_notifications: true,
      },
      ...overrides,
    };
    TestBed.configureTestingModule({
      providers: [
        {
          provide: AuthService,
          useValue: {
            state: () => ({ kind: verified ? 'authenticated' : 'unverified', user }),
            user: () => user,
            marketplaceEligible: () => verified,
          },
        },
      ],
    });
    return TestBed.inject(AuthPermissions);
  }

  it('resumes verification for a roleless unverified company', () => {
    expect(permissions({}, false).landing()).toBe('/auth/verify-email');
  });

  it('resumes the company information form from the restored account', () => {
    expect(permissions({}).landing()).toBe('/account/company-onboarding');
  });

  it.each(['pending', 'rejected', 'suspended'] as const)('opens the %s status', (status) => {
    const auth = permissions({
      organization_application: { id: 1, status, rejection_reason: null },
    });
    expect(auth.landing()).toBe('/account/organizations');
    expect(auth.canApplyAsCompany()).toBe(status === 'rejected');
  });

  it('uses the organization capability after approval', () => {
    const auth = permissions({
      organization_application: { id: 1, status: 'active', rejection_reason: null },
      available_workspaces: ['organization_workspace', 'owner_workspace'],
      marketplace_capabilities: ['organization_workspace', 'owner_workspace'],
      organization_memberships: [{ id: 1, organization_id: 1, roles: ['company_admin'] }],
    });
    expect(auth.landing()).toBe('/account/organization');
    expect(auth.has('owner_workspace')).toBe(true);
  });

  it('keeps an ordinary owner in the personal workspace', () => {
    const auth = permissions({
      account_category: 'owner',
      registration_intent: 'owner',
      marketplace_capabilities: ['owner_workspace'],
      available_workspaces: ['owner_workspace'],
    });
    expect(auth.landing()).toBe('/account/owner');
    expect(auth.canApplyAsCompany()).toBe(false);
  });

  it('routes an employee only to the dedicated employee workspace', () => {
    const auth = permissions({
      account_category: 'employee',
      registration_intent: null,
      available_workspaces: ['organization_workspace'],
      marketplace_capabilities: ['organization_workspace'],
      organization_memberships: [{ id: 2, organization_id: 3, roles: ['company_employee'] }],
    });
    expect(auth.landing()).toBe('/account/employee');
    expect(auth.has('employee_workspace')).toBe(true);
    expect(auth.canApplyAsCompany()).toBe(false);
  });
});

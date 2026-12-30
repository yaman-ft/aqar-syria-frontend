import { inject, Injectable } from '@angular/core';
import { MarketplaceCapability, MarketplaceRole, OrganizationRole } from '../api/models';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class AuthPermissions {
  private readonly auth = inject(AuthService);

  hasRole(role: MarketplaceRole) {
    return this.auth.user()?.authorization_roles.includes(role) === true;
  }

  has(capability: MarketplaceCapability) {
    const user = this.auth.user();
    if (capability === 'employee_workspace') {
      return (
        this.auth.marketplaceEligible() &&
        user?.account_category === 'employee' &&
        user.available_workspaces?.includes('organization_workspace') === true
      );
    }
    if (!this.auth.marketplaceEligible() || !user?.marketplace_capabilities?.includes(capability))
      return false;
    if (capability !== 'organization_workspace' || !user.available_workspaces) return true;
    return (
      user.available_workspaces.includes('organization_workspace') &&
      (user.organization_memberships?.length ?? 0) > 0
    );
  }

  hasOrganizationRole(role: OrganizationRole) {
    return (
      this.auth.marketplaceEligible() &&
      this.auth.context()?.membership.roles.includes(role) === true
    );
  }

  canApplyAsCompany() {
    const user = this.auth.user();
    return (
      this.auth.marketplaceEligible() &&
      user?.account_category === 'company' &&
      user.available_workspaces?.includes('company_onboarding') === true &&
      user.account_capabilities?.submit_organization_application === true &&
      (user.organization_application === null ||
        user.organization_application?.status === 'rejected')
    );
  }

  landing() {
    if (this.auth.state().kind === 'unverified') return '/auth/verify-email';
    const category = this.auth.user()?.account_category;
    if (category === 'employee') return '/account/employee';
    if (category === 'seeker') return '/account/seeker';
    if (category === 'owner') return '/account/owner';
    if (this.has('organization_workspace')) return '/account/organization';
    const user = this.auth.user();
    if (this.auth.marketplaceEligible() && user?.account_category === 'company') {
      if (!user.organization_application && this.canApplyAsCompany())
        return '/account/company-onboarding';
      if (user.account_capabilities?.view_organization_applications)
        return '/account/organizations';
    }
    if (this.has('owner_workspace')) return '/account/owner';
    if (this.has('seeker_workspace')) return '/account/seeker';
    return '/account/profile';
  }
}

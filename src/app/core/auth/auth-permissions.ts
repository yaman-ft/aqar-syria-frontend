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
    return (
      this.auth.marketplaceEligible() &&
      this.auth.user()?.marketplace_capabilities?.includes(capability) === true
    );
  }

  hasOrganizationRole(role: OrganizationRole) {
    return (
      this.auth.marketplaceEligible() &&
      this.auth.context()?.membership.roles.includes(role) === true
    );
  }

  landing() {
    if (this.auth.state().kind === 'unverified') return '/auth/verify-email';
    if (this.has('organization_workspace')) return '/account/organization';
    if (this.has('owner_workspace')) return '/account/owner';
    if (this.has('seeker_workspace')) return '/account/seeker';
    return '/account/profile';
  }
}

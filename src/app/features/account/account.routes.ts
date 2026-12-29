import { Routes } from '@angular/router';
import {
  accountLanding,
  companyOnboardingGuard,
  existingApplicationGuard,
  authGuard,
  organizationContextGuard,
  organizationManagerGuard,
  workspaceGuard,
} from '../../core/auth/auth.guard';

export const accountRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [accountLanding],
    loadComponent: () => import('./workspace-overview').then((m) => m.WorkspaceOverview),
  },
  {
    path: 'security',
    loadComponent: () => import('./account-security').then((m) => m.AccountSecurity),
  },
  {
    path: 'profile',
    canActivate: [workspaceGuard()],
    canDeactivate: [(profile: import('./profile').Profile) => profile.mayLeave()],
    loadComponent: () => import('./profile').then((m) => m.Profile),
  },
  {
    path: 'seeker',
    canActivate: [workspaceGuard('seeker_workspace')],
    canActivateChild: [workspaceGuard('seeker_workspace')],
    loadChildren: () => import('../seeker/seeker-routes').then((m) => m.seekerRoutes),
  },
  {
    path: 'owner',
    canActivate: [workspaceGuard('owner_workspace')],
    canActivateChild: [workspaceGuard('owner_workspace')],
    loadComponent: () => import('../owner/owner-shell').then((m) => m.OwnerShell),
    loadChildren: () => import('../owner/owner.routes').then((m) => m.ownerRoutes),
  },
  {
    path: 'organizations',
    canActivate: [authGuard, workspaceGuard()],
    loadComponent: () =>
      import('../organizations/organization-applications').then((m) => m.OrganizationApplications),
  },
  {
    path: 'company-onboarding',
    canActivate: [workspaceGuard(), companyOnboardingGuard],
    canDeactivate: [
      (page: import('../organizations/organization-applications').OrganizationApplications) =>
        page.mayLeave(),
    ],
    data: { apply: true, company: true },
    loadComponent: () =>
      import('../organizations/organization-applications').then((m) => m.OrganizationApplications),
  },
  {
    path: 'organizations/apply',
    canActivate: [workspaceGuard(), existingApplicationGuard],
    canDeactivate: [
      (page: import('../organizations/organization-applications').OrganizationApplications) =>
        page.mayLeave(),
    ],
    data: { apply: true },
    loadComponent: () =>
      import('../organizations/organization-applications').then((m) => m.OrganizationApplications),
  },
  {
    path: 'organization',
    canActivate: [workspaceGuard('organization_workspace')],
    loadComponent: () =>
      import('../dashboard/dashboard.component').then((m) => m.DashboardComponent),
  },
  {
    path: 'organization/profile',
    canActivate: [workspaceGuard('organization_workspace'), organizationContextGuard],
    canDeactivate: [
      (page: import('../organizations/organization-profile').OrganizationProfile) =>
        page.mayLeave(),
    ],
    loadComponent: () =>
      import('../organizations/organization-profile').then((m) => m.OrganizationProfile),
  },
  {
    path: 'organization/verification',
    canActivate: [workspaceGuard('organization_workspace'), organizationContextGuard],
    loadComponent: () =>
      import('../organizations/organization-verification').then((m) => m.OrganizationVerification),
  },
  {
    path: 'organization/contact-requests',
    canActivate: [workspaceGuard('organization_workspace'), organizationContextGuard],
    data: { organization: true, collection: 'contacts' },
    loadComponent: () => import('../owner/owner-collection').then((m) => m.OwnerCollection),
  },
  {
    path: 'organization/contact-requests/:id',
    canActivate: [workspaceGuard('organization_workspace'), organizationContextGuard],
    data: { organization: true },
    loadComponent: () => import('../owner/owner-contact').then((m) => m.OwnerContact),
  },
  {
    path: 'organization/properties/:id/edit',
    canActivate: [workspaceGuard('organization_workspace'), organizationManagerGuard],
    canDeactivate: [(page: import('../owner/property-editor').PropertyEditor) => page.mayLeave()],
    data: { organization: true },
    loadComponent: () => import('../owner/property-editor').then((m) => m.PropertyEditor),
  },
  {
    path: 'organization/properties/new',
    canActivate: [workspaceGuard('organization_workspace'), organizationManagerGuard],
    canDeactivate: [(page: import('../owner/property-editor').PropertyEditor) => page.mayLeave()],
    data: { organization: true },
    loadComponent: () => import('../owner/property-editor').then((m) => m.PropertyEditor),
  },
  {
    path: 'organization/listings/new',
    canActivate: [workspaceGuard('organization_workspace'), organizationManagerGuard],
    canDeactivate: [(page: import('../owner/listing-editor').ListingEditor) => page.mayLeave()],
    data: { organization: true },
    loadComponent: () => import('../owner/listing-editor').then((m) => m.ListingEditor),
  },
  ...(['properties', 'listings'] as const).map((resource) => ({
    path: 'organization/' + resource,
    canActivate: [workspaceGuard('organization_workspace'), organizationContextGuard],
    data: { resource },
    loadComponent: () =>
      import('../organizations/organization-resources').then((m) => m.OrganizationResources),
  })),
  ...(['members', 'invitations'] as const).map((section) => ({
    path: 'organization/' + section,
    canActivate: [workspaceGuard('organization_workspace'), organizationContextGuard],
    canDeactivate: [
      (page: import('../organizations/organization-team').OrganizationTeam) => page.mayLeave(),
    ],
    data: { invitations: section === 'invitations' },
    loadComponent: () =>
      import('../organizations/organization-team').then((m) => m.OrganizationTeam),
  })),
  {
    path: 'favorites',
    canActivate: [workspaceGuard('listing_favorites')],
    loadComponent: () => import('./favorites').then((m) => m.Favorites),
  },
  {
    path: 'notifications',
    canActivate: [workspaceGuard()],
    loadComponent: () => import('./notifications').then((m) => m.Notifications),
  },
  {
    path: 'contact-requests',
    canActivate: [workspaceGuard('contact_requests')],
    loadComponent: () => import('./sent-contacts').then((m) => m.SentContacts),
  },
  {
    path: 'contact-requests/:id',
    canActivate: [workspaceGuard('contact_requests')],
    loadComponent: () => import('./sent-contacts').then((m) => m.SentContacts),
  },
];

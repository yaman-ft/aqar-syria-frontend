import { Routes } from '@angular/router';
import {
  accountLanding,
  companyOnboardingGuard,
  existingApplicationGuard,
  authGuard,
  workspaceGuard,
  employeeWorkspaceGuard,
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
    path: 'employee',
    canActivate: [workspaceGuard('employee_workspace'), employeeWorkspaceGuard],
    loadComponent: () =>
      import('../organizations/employee-workspace').then((m) => m.EmployeeWorkspace),
    loadChildren: () => import('../organizations/employee.routes').then((m) => m.employeeRoutes),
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
      import('../organizations/organization-shell').then((m) => m.OrganizationShell),
    loadChildren: () =>
      import('../organizations/organization.routes').then((m) => m.organizationRoutes),
  },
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

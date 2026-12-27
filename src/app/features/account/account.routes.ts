import { Routes } from '@angular/router';
import { accountLanding, workspaceGuard } from '../../core/auth/auth.guard';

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
    path: 'organization',
    canActivate: [workspaceGuard('organization_workspace')],
    loadComponent: () =>
      import('../dashboard/dashboard.component').then((m) => m.DashboardComponent),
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

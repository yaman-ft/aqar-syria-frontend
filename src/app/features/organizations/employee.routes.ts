import { Routes } from '@angular/router';
import { organizationContextGuard } from '../../core/auth/auth.guard';

export const employeeRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./employee-dashboard').then((m) => m.EmployeeDashboard),
  },
  ...(['properties', 'listings'] as const).map((resource) => ({
    path: resource,
    canActivate: [organizationContextGuard],
    data: { resource, organization: true },
    loadComponent: () => import('./organization-resources').then((m) => m.OrganizationResources),
  })),
  {
    path: 'contact-requests',
    canActivate: [organizationContextGuard],
    data: { organization: true, collection: 'contacts' },
    loadComponent: () => import('../owner/owner-collection').then((m) => m.OwnerCollection),
  },
];

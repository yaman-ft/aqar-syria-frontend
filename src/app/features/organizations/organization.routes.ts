import { inject } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { map } from 'rxjs';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { organizationContextGuard, organizationManagerGuard } from '../../core/auth/auth.guard';

const organizationAdminGuard: CanActivateFn = () => {
  const permissions = inject(AuthPermissions);
  const router = inject(Router);
  return inject(AuthService)
    .refreshContext()
    .pipe(
      map((context) =>
        !context
          ? router.parseUrl('/account/organization')
          : permissions.hasOrganizationRole('company_admin') || router.parseUrl('/forbidden'),
      ),
    );
};

const recordGuard: CanActivateFn = (route) => {
  const id = route.paramMap.get('id') ?? '';
  const valid =
    route.data['ownerRecord'] === 'property'
      ? /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)
      : /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id));
  return valid || inject(Router).parseUrl('/account/organization');
};

export const organizationRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./organization-dashboard').then((m) => m.OrganizationDashboard),
  },
  {
    path: 'profile',
    canActivate: [organizationAdminGuard],
    data: { organization: true },
    canDeactivate: [
      (page: import('./organization-profile').OrganizationProfile) => page.mayLeave(),
    ],
    loadComponent: () => import('./organization-profile').then((m) => m.OrganizationProfile),
  },
  {
    path: 'verification',
    canActivate: [organizationManagerGuard],
    loadComponent: () =>
      import('./organization-verification').then((m) => m.OrganizationVerification),
  },
  {
    path: 'contact-requests',
    canActivate: [organizationContextGuard],
    data: { organization: true, collection: 'contacts' },
    loadComponent: () => import('../owner/owner-collection').then((m) => m.OwnerCollection),
  },
  {
    path: 'contact-requests/:id',
    canActivate: [organizationContextGuard, recordGuard],
    data: { organization: true, ownerRecord: 'listing' },
    loadComponent: () => import('../owner/owner-contact').then((m) => m.OwnerContact),
  },
  {
    path: 'properties/:id/edit',
    canActivate: [organizationManagerGuard, recordGuard],
    canDeactivate: [(page: import('../owner/property-editor').PropertyEditor) => page.mayLeave()],
    data: { organization: true, ownerRecord: 'property' },
    loadComponent: () => import('../owner/property-editor').then((m) => m.PropertyEditor),
  },
  {
    path: 'properties/new',
    canActivate: [organizationManagerGuard],
    canDeactivate: [(page: import('../owner/property-editor').PropertyEditor) => page.mayLeave()],
    data: { organization: true },
    loadComponent: () => import('../owner/property-editor').then((m) => m.PropertyEditor),
  },
  {
    path: 'listings/new',
    canActivate: [organizationManagerGuard],
    canDeactivate: [(page: import('../owner/listing-editor').ListingEditor) => page.mayLeave()],
    data: { organization: true },
    loadComponent: () => import('../owner/listing-editor').then((m) => m.ListingEditor),
  },
  ...(['properties', 'listings'] as const).map((resource) => ({
    path: resource,
    canActivate: [organizationContextGuard],
    data: { resource, organization: true },
    loadComponent: () => import('./organization-resources').then((m) => m.OrganizationResources),
  })),
  ...(['members', 'invitations'] as const).map((section) => ({
    path: section,
    canActivate: [organizationAdminGuard],
    canDeactivate: [(page: import('./organization-team').OrganizationTeam) => page.mayLeave()],
    data: { organization: true, invitations: section === 'invitations' },
    loadComponent: () => import('./organization-team').then((m) => m.OrganizationTeam),
  })),

  ...(['media', 'verification', 'detail'] as const).map((mode) => ({
    path: 'properties/:id' + (mode === 'detail' ? '' : '/' + mode),
    canActivate: [
      mode === 'detail' ? organizationContextGuard : organizationManagerGuard,
      recordGuard,
    ],
    data: { organization: true, ownerRecord: 'property', mode },
    loadComponent: () => import('../owner/owner-property').then((m) => m.OwnerProperty),
  })),
  {
    path: 'listings/:id/edit',
    canActivate: [organizationManagerGuard, recordGuard],
    canDeactivate: [(page: import('../owner/listing-editor').ListingEditor) => page.mayLeave()],
    data: { organization: true, ownerRecord: 'listing' },
    loadComponent: () => import('../owner/listing-editor').then((m) => m.ListingEditor),
  },
  ...(['history', 'detail'] as const).map((mode) => ({
    path: 'listings/:id' + (mode === 'history' ? '/history' : ''),
    canActivate: [organizationContextGuard, recordGuard],
    data: { organization: true, ownerRecord: 'listing', history: mode === 'history' },
    loadComponent: () => import('../owner/owner-listing').then((m) => m.OwnerListing),
  })),
  {
    path: 'renewals',
    canActivate: [organizationContextGuard],
    data: { collection: 'renewals', organization: true },
    loadComponent: () => import('../owner/owner-collection').then((m) => m.OwnerCollection),
  },
];

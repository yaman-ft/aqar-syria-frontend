import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from './auth.service';
import { AuthPermissions } from './auth-permissions';
import { MarketplaceCapability } from '../api/models';

export const authGuard: CanActivateFn = (_route, state) => {
  const router = inject(Router);
  const auth = inject(AuthService);
  return auth.refresh().pipe(
    map((user) => {
      if (user) return true;
      switch (auth.state().kind) {
        case 'forbidden':
          return router.createUrlTree(['/forbidden']);
        case 'guest':
          return router.createUrlTree(['/auth/login'], { queryParams: { returnUrl: state.url } });
        default:
          return router.createUrlTree(['/service-unavailable']);
      }
    }),
  );
};

export const guestHomeGuard = (() => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const permissions = inject(AuthPermissions);
  return auth.refresh().pipe(map((user) => (user ? router.parseUrl(permissions.landing()) : true)));
}) satisfies CanActivateFn;

export const memberHomeGuard = ((_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const permissions = inject(AuthPermissions);
  return auth.refresh().pipe(
    map(() => {
      if (auth.marketplaceEligible()) return router.parseUrl(permissions.landing());
      switch (auth.state().kind) {
        case 'guest':
          return router.createUrlTree(['/auth/login'], { queryParams: { returnUrl: state.url } });
        case 'unverified':
          return router.parseUrl('/auth/verify-email');
        case 'forbidden':
          return router.parseUrl('/forbidden');
        default:
          return router.parseUrl('/service-unavailable');
      }
    }),
  );
}) satisfies CanActivateFn;

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const permissions = inject(AuthPermissions);
  const destination = () => permissions.landing();
  if (auth.state().kind === 'initializing' && !auth.pending()) {
    return auth.refresh().pipe(map((user) => (user ? router.parseUrl(destination()) : true)));
  }
  return auth.user() ? router.parseUrl(destination()) : true;
};

export const accountLanding: CanActivateFn = () =>
  inject(Router).parseUrl(inject(AuthPermissions).landing());

export const companyOnboardingGuard: CanActivateFn = () => {
  const permissions = inject(AuthPermissions);
  const router = inject(Router);
  return permissions.canApplyAsCompany() || router.parseUrl(permissions.landing());
};

export const existingApplicationGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const permissions = inject(AuthPermissions);
  const router = inject(Router);
  if (auth.user()?.account_category !== 'company') return true;
  return router.parseUrl(
    permissions.canApplyAsCompany() ? '/account/company-onboarding' : permissions.landing(),
  );
};

export const organizationContextGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth
    .refreshContext()
    .pipe(
      map((context) =>
        context
          ? true
          : router.parseUrl(
              auth.user()?.account_category === 'employee'
                ? '/account/employee'
                : '/account/organization',
            ),
      ),
    );
};

export const employeeWorkspaceGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.user()?.account_category === 'employee'
    ? true
    : router.parseUrl(inject(AuthPermissions).landing());
};

export const organizationManagerGuard: CanActivateFn = () => {
  const permissions = inject(AuthPermissions);
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.refreshContext().pipe(
    map((context) => {
      if (!context)
        return router.parseUrl(
          auth.user()?.account_category === 'employee'
            ? '/account/employee'
            : '/account/organization',
        );
      return permissions.hasOrganizationRole('company_admin') ||
        permissions.hasOrganizationRole('developer')
        ? true
        : router.parseUrl('/forbidden');
    }),
  );
};

export const workspaceGuard =
  (capability?: MarketplaceCapability): CanActivateFn =>
  () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    if (auth.state().kind === 'unverified') return router.parseUrl('/auth/verify-email');
    if (!auth.marketplaceEligible() || (capability && !inject(AuthPermissions).has(capability)))
      return router.parseUrl('/forbidden');
    return true;
  };

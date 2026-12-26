import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from './auth.service';
import { AuthPermissions } from './auth-permissions';
import { MarketplaceCapability } from '../api/models';

export const authGuard: CanActivateFn = () => {
  const router = inject(Router);
  const auth = inject(AuthService);
  return auth.refresh().pipe(
    map((user) => {
      if (user) return true;
      switch (auth.state().kind) {
        case 'forbidden':
          return router.createUrlTree(['/forbidden']);
        case 'guest':
          return router.createUrlTree(['/auth/login']);
        default:
          return router.createUrlTree(['/service-unavailable']);
      }
    }),
  );
};

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const permissions = inject(AuthPermissions);
  if (auth.state().kind === 'initializing' && !auth.pending()) {
    return auth
      .refresh()
      .pipe(map((user) => (user ? router.parseUrl(permissions.landing()) : true)));
  }
  return auth.user() ? router.parseUrl(permissions.landing()) : true;
};

export const accountLanding: CanActivateFn = () =>
  inject(Router).parseUrl(inject(AuthPermissions).landing());

export const workspaceGuard =
  (capability?: MarketplaceCapability): CanActivateFn =>
  () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    if (auth.state().kind === 'unverified') return router.parseUrl('/account/security');
    if (!auth.marketplaceEligible() || (capability && !inject(AuthPermissions).has(capability)))
      return router.parseUrl('/forbidden');
    return true;
  };

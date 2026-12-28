import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guard';

import { RouteStatus } from './shared/route-status';

export const routes: Routes = [
  {
    path: 'auth',
    loadComponent: () => import('./layouts/account-layout').then((m) => m.AccountLayout),
    children: [
      {
        path: 'login',
        canActivate: [guestGuard],
        loadComponent: () =>
          import('./features/auth/login.component').then((m) => m.LoginComponent),
      },
      {
        path: 'signup',
        canActivate: [guestGuard],
        loadComponent: () =>
          import('./features/auth/signup.component').then((m) => m.SignupComponent),
      },
      {
        path: 'verify-email',
        canActivate: [authGuard],
        loadComponent: () => import('./features/auth/verify-email').then((m) => m.VerifyEmail),
      },
      {
        path: 'forgot-password',
        loadComponent: () => import('./features/auth/password-reset').then((m) => m.PasswordReset),
      },
      {
        path: 'reset-password',
        loadComponent: () => import('./features/auth/password-reset').then((m) => m.PasswordReset),
      },
    ],
  },
  {
    path: 'reset-password',
    loadComponent: () => import('./layouts/account-layout').then((m) => m.AccountLayout),
    children: [
      {
        path: '',
        loadComponent: () => import('./features/auth/password-reset').then((m) => m.PasswordReset),
      },
    ],
  },
  {
    path: 'organization-invitations/respond',
    loadComponent: () =>
      import('./features/organizations/invitation-response').then((m) => m.InvitationResponse),
  },
  { path: 'forbidden', data: { status: 'forbidden' }, component: RouteStatus },
  {
    path: 'service-unavailable',
    data: { status: 'sessionUnavailable' },
    component: RouteStatus,
  },
  {
    path: 'about-us',
    loadComponent: () =>
      import('./features/public/about-us/about-us.component').then((m) => m.AboutUsComponent),
  },
  {
    path: 'dashboard',
    redirectTo: 'account',
    pathMatch: 'full',
  },
  {
    path: 'account',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/account/workspace-layout').then((m) => m.WorkspaceLayout),
    loadChildren: () => import('./features/account/account.routes').then((m) => m.accountRoutes),
  },
  {
    path: '',
    loadComponent: () => import('./layouts/public-layout').then((m) => m.PublicLayout),
    loadChildren: () => import('./features/public/public.routes').then((m) => m.publicRoutes),
  },
  { path: '**', data: { status: 'resourceMissing' }, component: RouteStatus },
];

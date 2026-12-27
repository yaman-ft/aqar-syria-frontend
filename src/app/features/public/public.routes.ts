import type { Routes } from '@angular/router';
import { guestHomeGuard, memberHomeGuard } from '../../core/auth/auth.guard';

export const publicRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    canActivate: [guestHomeGuard],
    loadComponent: () => import('./home.component').then((module) => module.HomeComponent),
  },
  {
    path: 'home',
    canActivate: [memberHomeGuard],
    loadComponent: () => import('../home/member-home').then((m) => m.MemberHome),
  },
  {
    path: 'listings',
    loadComponent: () => import('./listings.component').then((module) => module.ListingsComponent),
  },
  {
    path: 'listings/:slug',
    loadComponent: () => import('./listing-details').then((module) => module.ListingDetails),
  },
  { path: 'map', loadComponent: () => import('./map-view').then((module) => module.MapView) },
];

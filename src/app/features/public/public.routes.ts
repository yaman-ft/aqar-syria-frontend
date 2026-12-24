import type { Routes } from '@angular/router';

export const publicRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./home.component').then((module) => module.HomeComponent),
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

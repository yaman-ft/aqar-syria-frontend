import { Routes } from '@angular/router';
import { workspaceGuard } from '../../core/auth/auth.guard';

export const seekerRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./seeker-home').then((m) => m.SeekerHome),
  },
  {
    path: 'preferences',
    loadComponent: () => import('./preference-list').then((m) => m.PreferenceList),
  },
  {
    path: 'preferences/new',
    canDeactivate: [(form: import('./preference-form').PreferenceForm) => form.mayLeave()],
    loadComponent: () => import('./preference-form').then((m) => m.PreferenceForm),
  },
  {
    path: 'preferences/:id/edit',
    canDeactivate: [(form: import('./preference-form').PreferenceForm) => form.mayLeave()],
    loadComponent: () => import('./preference-form').then((m) => m.PreferenceForm),
  },
  {
    path: 'recommendations',
    loadComponent: () => import('./recommendations').then((m) => m.Recommendations),
  },
  {
    path: 'favorites',
    canActivate: [workspaceGuard('listing_favorites')],
    loadComponent: () => import('../account/favorites').then((m) => m.Favorites),
  },
  {
    path: 'contact-requests',
    canActivate: [workspaceGuard('contact_requests')],
    loadComponent: () => import('../account/sent-contacts').then((m) => m.SentContacts),
  },
  {
    path: 'contact-requests/:id',
    canActivate: [workspaceGuard('contact_requests')],
    loadComponent: () => import('../account/sent-contacts').then((m) => m.SentContacts),
  },
];

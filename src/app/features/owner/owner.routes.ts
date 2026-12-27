import { CanActivateFn, CanDeactivateFn, Router, Routes } from '@angular/router';
import { inject } from '@angular/core';
import { OwnerEditor } from './owner-editor';

const leaveEditor: CanDeactivateFn<OwnerEditor> = (component) => component.mayLeave();
const recordGuard: CanActivateFn = (route) => {
  const id = route.paramMap.get('id') ?? '';
  const valid =
    route.data['ownerRecord'] === 'property'
      ? /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)
      : /^[1-9]\d*$/.test(id) && Number.isSafeInteger(Number(id));
  return valid || inject(Router).parseUrl('/account/owner');
};
const propertyRecord = { canActivate: [recordGuard], data: { ownerRecord: 'property' } };
const listingRecord = { canActivate: [recordGuard], data: { ownerRecord: 'listing' } };
const collection = () => import('./owner-collection').then((module) => module.OwnerCollection);
const property = () => import('./owner-property').then((module) => module.OwnerProperty);
const listing = () => import('./owner-listing').then((module) => module.OwnerListing);
const propertyEditor = () => import('./property-editor').then((module) => module.PropertyEditor);
const listingEditor = () => import('./listing-editor').then((module) => module.ListingEditor);

export const ownerRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./owner-overview').then((module) => module.OwnerOverview),
  },
  { path: 'properties', data: { collection: 'properties' }, loadComponent: collection },
  { path: 'properties/new', canDeactivate: [leaveEditor], loadComponent: propertyEditor },
  {
    ...propertyRecord,
    path: 'properties/:id/edit',
    canDeactivate: [leaveEditor],
    loadComponent: propertyEditor,
  },
  {
    ...propertyRecord,
    path: 'properties/:id/media',
    data: { ...propertyRecord.data, mode: 'media' },
    loadComponent: property,
  },
  {
    ...propertyRecord,
    path: 'properties/:id/verification',
    data: { ...propertyRecord.data, mode: 'verification' },
    loadComponent: property,
  },
  { ...propertyRecord, path: 'properties/:id', loadComponent: property },
  { path: 'listings', data: { collection: 'listings' }, loadComponent: collection },
  { path: 'listings/new', canDeactivate: [leaveEditor], loadComponent: listingEditor },
  {
    ...listingRecord,
    path: 'listings/:id/edit',
    canDeactivate: [leaveEditor],
    loadComponent: listingEditor,
  },
  {
    ...listingRecord,
    path: 'listings/:id/history',
    data: { ...listingRecord.data, history: true },
    loadComponent: listing,
  },
  { ...listingRecord, path: 'listings/:id', loadComponent: listing },
  {
    path: 'verification',
    data: { collection: 'properties', verification: true },
    loadComponent: collection,
  },
  { path: 'renewals', data: { collection: 'renewals' }, loadComponent: collection },
  { path: 'contact-requests', data: { collection: 'contacts' }, loadComponent: collection },
  {
    ...listingRecord,
    path: 'contact-requests/:id',
    loadComponent: () => import('./owner-contact').then((module) => module.OwnerContact),
  },
];

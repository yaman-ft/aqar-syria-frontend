import type { RegionBoundary } from './location-boundary';
import { HttpClient, HttpEventType } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { filter, map, tap } from 'rxjs';
import { requireSafeIds } from '../../core/api/models';
import type { LocationType } from '../public/market.models';

export const availability = ['available', 'reserved', 'sold', 'rented', 'unavailable'] as const;
export const listingStates = [
  'draft',
  'pending_review',
  'published',
  'rejected',
  'expired',
  'suspended',
  'closed',
  'archived',
] as const;
export type ListingState = (typeof listingStates)[number];
export type AttributeValue = string | number | boolean | number[] | null;
export interface Reference {
  id: number;
  code: string;
  name_ar: string;
  name_en: string | null;
  is_active: boolean;
}
export interface Location extends Omit<Reference, 'id'> {
  id: string;
  parent_id: string | null;
  location_type: LocationType;
}
export interface Attribute extends Reference {
  data_type: 'integer' | 'decimal' | 'boolean' | 'text' | 'date' | 'single_select' | 'multi_select';
  unit: string | null;
  is_required: boolean;
  min_value: string | null;
  max_value: string | null;
  options: Reference[];
}
export interface PropertyInput {
  property_type_id: number;
  location_id: string;
  total_area: string;
  net_area: string | null;
  private_address: string | null;
  private_latitude: string | null;
  private_longitude: string | null;
  location_visibility: 'private' | 'approximate';
  availability_status: (typeof availability)[number];
  attributes?: { attribute_id: number; value: AttributeValue }[];
  amenity_ids?: number[];
}
export type PublicLocationStatus =
  | 'private'
  | 'resolved'
  | 'invalid_location_reference'
  | 'unsupported_location'
  | 'unconfirmed_or_inactive_location'
  | 'missing_trusted_center'
  | 'private_coordinate_collision';

export interface ManagedProperty extends PropertyInput {
  updated_at?: string;
  public_location_status?: PublicLocationStatus;
  id: string;
  organization_id: number | null;
  attributes: NonNullable<PropertyInput['attributes']>;
  amenity_ids: number[];
  public_latitude?: string;
  public_longitude?: string;
}

export interface Property extends ManagedProperty {
  location_trail: Location[];
  media_limits?: {
    max_images: number;
    max_kibibytes: number;
    max_batch_files?: number;
    max_request_bytes?: number;
    processing_available?: boolean;
  };
}

export interface PropertySummary {
  id: string;
  property_type_id: number | null;
  location: Location | null;
  total_area: string | null;
  availability_status: PropertyInput['availability_status'] | null;
  cover_id: string | null;
  verification_status: Verification['status'] | null;
}
export interface ListingInput {
  title: string;
  description: string;
  purpose: 'sale' | 'rent';
  price: string;
  currency_id: number;
  advertiser_relationship: string;
  rental_period: string | null;
  is_negotiable: boolean;
  contact_whatsapp?: string | null;
}
export interface Listing extends ListingInput {
  id: number;
  property_id: string;
  organization_id: number | null;
  publication_status: ListingState;
  published_at: string | null;
  expires_at: string | null;
  updated_at: string;
  slug: string;
  publicly_visible?: boolean;
  cover_id?: string | null;
  latest_review?: string | null;
  latest_renewal?: Renewal['status'] | null;
  reviewed_images?: Media[];
  uses_media_snapshot?: boolean;
}
export interface Overview {
  properties: number;
  published: number;
  pending_review: number;
  expired: number;
  pending_renewals: number;
  new_contacts: number;
  status_distribution: Partial<Record<ListingState, number>>;
  recent: Listing[];
  attention: Listing[];
}
export type ContactStatus = 'new' | 'contacted' | 'closed';
export type ContactDecision = 'pending' | 'approved' | 'rejected' | 'revoked';
export interface Contact {
  decision?: ContactDecision | null;
  id: number;
  listing_id: number;
  status: ContactStatus;
  message: string;
  contact_method: 'email';
  organization_id?: number | null;
  shared_contact?: string;
  created_at: string;
  notes?: { id: number; body: string; created_at: string }[];
  status_changes?: {
    from_status: ContactStatus | null;
    to_status: ContactStatus;
    created_at: string;
  }[];
}
export interface Renewal {
  id: number;
  listing_id: number;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  requested_at: string;
  reviewed_at: string | null;
  previous_expires_at?: string | null;
  new_expires_at: string | null;
  reason: string | null;
}
export interface Media {
  id: string;
  alt_text: string | null;
  is_cover: boolean;
  sort_order: number;
}
export interface Verification {
  id: number;
  status: 'pending_review' | 'verified' | 'rejected' | 'revoked';
  reason: string | null;
  documents: { id: number; mime: string; size: number }[];
}
export const historyKinds = ['status', 'prices', 'reviews', 'renewals'] as const;
export type HistoryKind = (typeof historyKinds)[number];
export interface HistoryRow extends Partial<Renewal> {
  id: number;
  old_status?: ListingState | null;
  new_status?: ListingState;
  old_price?: string;
  new_price?: string;
  old_currency_id?: number;
  new_currency_id?: number;
  reason?: string | null;
  decision?: string;
  changed_at?: string;
}
interface Envelope<T> {
  data: T;
}
export interface Page<T> extends Envelope<T[]> {
  links: { next: string | null; prev: string | null };
}
export interface HistoryPage extends Envelope<HistoryRow[]> {
  next_page_url: string | null;
  prev_page_url: string | null;
}

const root = '/api/v1';
const advertiser = root + '/advertiser';
const personal = advertiser + '/personal';
const properties = advertiser + '/properties';
const listings = advertiser + '/listings';
const options = { headers: { Accept: 'application/json' }, transferCache: false } as const;

export function effectiveStatus(listing: Listing, now = Date.now()): ListingState {
  return listing.publication_status === 'published' &&
    listing.expires_at &&
    Date.parse(listing.expires_at) <= now
    ? 'expired'
    : listing.publication_status;
}

@Injectable({ providedIn: 'root' })
export class OwnerApi {
  private readonly http = inject(HttpClient);

  private data<T>(
    url: string,
    method = 'GET',
    body?: unknown,
    params?: Record<string, string | number>,
  ) {
    return this.http
      .request<Envelope<T>>(method, url, { ...options, body, params })
      .pipe(map((response) => response.data));
  }

  private page<T>(url: string, params: Record<string, string | number>) {
    return this.http.get<Page<T>>(url, { ...options, params });
  }

  overview() {
    return this.data<Overview>(personal + '/overview');
  }
  properties(page: number, filters: Record<string, string | number> = {}) {
    return this.http.get<{ data: PropertySummary[]; next_page_url: string | null }>(
      personal + '/properties',
      { ...options, params: { page, ...filters } },
    );
  }
  property(id: string) {
    return this.data<Property>(personal + '/properties/' + encodeURIComponent(id));
  }
  managedProperty(id: string) {
    return this.data<ManagedProperty>(properties + '/' + encodeURIComponent(id));
  }
  saveProperty(body: Partial<PropertyInput> & { organization_id?: number }, id?: string) {
    return this.data<ManagedProperty>(
      id ? properties + '/' + encodeURIComponent(id) : properties,
      id ? 'PATCH' : 'POST',
      body,
    );
  }
  deleteProperty(id: string) {
    return this.http.delete(properties + '/' + encodeURIComponent(id), options);
  }

  references(type: 'countries' | 'property-types' | 'amenities' | 'currencies') {
    return this.data<Reference[]>(root + '/' + type);
  }
  locations(params: Record<string, string | number>) {
    return this.page<Location>(root + '/locations', params);
  }
  attributes(id: number) {
    requireSafeIds(id);
    return this.data<Attribute[]>(root + '/property-types/' + id + '/attributes');
  }

  listings(page: number, status: string) {
    return this.page<Listing>(personal + '/listings', status ? { page, status } : { page });
  }
  listing(id: number, organization = false) {
    requireSafeIds(id);
    return this.data<Listing>(organization ? this.listingUrl(id) : personal + '/listings/' + id);
  }
  saveListing(body: ListingInput | (ListingInput & { property_id: string }), id?: number) {
    return this.data<Listing>(id ? this.listingUrl(id) : listings, id ? 'PATCH' : 'POST', body);
  }
  listingAction(id: number, action: 'submit' | 'renew' | 'close' | 'archive', reason?: string) {
    return this.data<Listing | Renewal>(
      this.listingUrl(id) + '/' + action,
      'POST',
      reason ? { reason } : {},
    );
  }
  deleteListing(id: number) {
    return this.http.delete(this.listingUrl(id), options);
  }
  history(id: number, kind: HistoryKind, page: number) {
    return this.http.get<HistoryPage>(this.listingUrl(id) + '/history/' + kind, {
      ...options,
      params: { page },
    });
  }
  renewals(page: number, status: string) {
    return this.http.get<{ data: Renewal[]; next_page_url: string | null }>(
      personal + '/renewals',
      { ...options, params: status ? { page, status } : { page } },
    );
  }

  contacts(page: number, status: string, organization?: number) {
    return this.page<Contact>((organization ? advertiser : personal) + '/contact-requests', {
      page,
      ...(status ? { status } : {}),
      ...(organization ? { organization_id: organization } : {}),
    });
  }
  contact(id: number, organization?: number) {
    return this.data<Contact>((organization ? advertiser : personal) + '/contact-requests/' + id);
  }
  contactDecision(id: number, decision: Exclude<ContactDecision, 'pending'>) {
    return this.data<Contact>(
      advertiser + '/contact-requests/' + id + '/decision',
      'POST',
      decision === 'approved' ? { decision, consent: true } : { decision },
    );
  }
  contactStatus(id: number, status: Exclude<ContactStatus, 'new'>) {
    return this.data<Contact>(advertiser + '/contact-requests/' + id + '/status', 'PATCH', {
      status,
    });
  }
  contactNote(id: number, body: string) {
    return this.data<Contact>(advertiser + '/contact-requests/' + id + '/notes', 'POST', { body });
  }

  media(id: string) {
    return this.data<Media[]>(this.mediaUrl(id));
  }
  boundary(id: string) {
    return this.data<RegionBoundary | null>(
      personal + '/locations/' + encodeURIComponent(id) + '/boundary',
    );
  }

  upload(
    id: string,
    files: readonly File[],
    progress: (percent: number) => void = () => undefined,
  ) {
    return this.http
      .post<Envelope<Media[]>>(this.mediaUrl(id), this.files('images[]', files), {
        ...options,
        observe: 'events',
        reportProgress: true,
      })
      .pipe(
        tap((event) => {
          if (event.type === HttpEventType.UploadProgress && event.total)
            progress(Math.round((event.loaded * 100) / event.total));
        }),
        filter((event) => event.type === HttpEventType.Response),
        map((event) => event.body?.data ?? []),
      );
  }
  editMedia(id: string, media: string, alt_text: string | null) {
    return this.data<Media>(this.mediaUrl(id, media), 'PATCH', { alt_text });
  }
  cover(id: string, media: string) {
    return this.data<Media>(this.mediaUrl(id, media) + '/cover', 'PUT', {});
  }
  reorder(id: string, media_ids: string[]) {
    return this.data<Media[]>(this.mediaUrl(id) + '/reorder', 'PUT', { media_ids });
  }
  deleteMedia(id: string, media: string) {
    return this.http.delete(this.mediaUrl(id, media), options);
  }
  thumbnail(id: string, media: string) {
    return this.mediaUrl(id, media) + '/thumbnail';
  }
  verification(id: string) {
    return this.data<Verification | null>(
      personal + '/properties/' + encodeURIComponent(id) + '/verification',
    );
  }
  submitVerification(id: string, files: readonly File[]) {
    return this.data<Verification>(
      properties + '/' + encodeURIComponent(id) + '/verifications',
      'POST',
      this.files('documents[]', files),
    );
  }

  private listingUrl(id: number) {
    requireSafeIds(id);
    return listings + '/' + id;
  }
  private mediaUrl(id: string, media?: string) {
    return (
      properties +
      '/' +
      encodeURIComponent(id) +
      '/media' +
      (media ? '/' + encodeURIComponent(media) : '')
    );
  }
  private files(key: string, files: readonly File[]) {
    const body = new FormData();
    for (const file of files) body.append(key, file);
    return body;
  }
}

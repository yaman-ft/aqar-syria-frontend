import { OwnerRequestState } from './owner-request-state';
import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, map, Observable, of, switchMap } from 'rxjs';
import {
  availability,
  Contact,
  ContactDecision,
  effectiveStatus,
  Listing,
  listingStates,
  Location,
  PropertySummary,
  Reference,
  Renewal,
} from './owner-api';
import { OrganizationApi } from '../organizations/organization-api';
import { contactDecisionLabel, ownerLabel } from './owner-labels';
import { OwnerPage } from './owner-page';
import { NotificationCount } from '../account/notification-count';

interface Row {
  id: string | number;
  target: string | number;
  title: string;
  status: string;
  details?: string;
  date?: string | null;
  expires?: string | null;
  reason?: string | null;
  photo?: string;
  verification?: string | null;
  review?: string | null;
  decision?: ContactDecision | null;
  renewal?: string | null;
}

@Component({
  imports: [OwnerRequestState, RouterLink, DatePipe],
  styleUrl: './owner.css',
  templateUrl: './owner-collection.html',
})
export class OwnerCollection extends OwnerPage {
  protected readonly kind: 'properties' | 'listings' | 'renewals' | 'contacts' =
    this.route.snapshot.data['collection'];
  protected readonly organizationMode = this.route.snapshot.data['organization'] === true;
  protected readonly verificationMode = this.route.snapshot.data['verification'] === true;
  protected readonly title = {
    properties: { ar: 'عقاراتي', en: 'My properties' },
    listings: { ar: 'إعلاناتي', en: 'My listings' },
    renewals: { ar: 'طلبات التجديد', en: 'Renewal requests' },
    contacts: { ar: 'طلبات التواصل الواردة', en: 'Incoming contact requests' },
  }[this.kind];
  protected readonly filters = {
    properties: [],
    listings: listingStates,
    renewals: ['pending', 'approved', 'rejected', 'cancelled'],
    contacts: ['new', 'contacted', 'closed'],
  }[this.kind];
  protected readonly label = ownerLabel;
  protected readonly decisionLabel = contactDecisionLabel;
  protected readonly page = signal(1);
  protected readonly next = signal(false);
  protected readonly rows = signal<Row[]>([]);
  private readonly organizations = inject(OrganizationApi);
  private readonly notifications = inject(NotificationCount);
  protected readonly total = signal<number | null>(null);
  protected readonly statusFilter = signal(
    this.filters.find((value) => value === this.route.snapshot.queryParamMap.get('status')) ?? '',
  );
  protected readonly availability = availability;
  protected readonly types = signal<Reference[]>([]);
  protected readonly regions = signal<Location[]>([]);
  private readonly propertyFilters = signal<Record<string, string>>({});

  constructor() {
    super();
    if (this.kind === 'properties') {
      this.watch(
        () => this.api.references('property-types'),
        (types) => this.types.set(types),
      );
      this.watch(
        () =>
          this.api.references('countries').pipe(
            switchMap((countries) => {
              const syria = countries.find((country) => country.code === 'SY');
              return syria
                ? this.api
                    .locations({ country_id: syria.id, type: 'governorate' })
                    .pipe(map((page) => page.data))
                : of([]);
            }),
          ),
        (regions) => this.regions.set(regions),
      );
    }
    this.watch(
      () => {
        const contactRevision = this.kind === 'contacts' ? this.notifications.contactChanges() : 0;
        return this.load(this.page(), this.statusFilter(), this.locale.current(), contactRevision);
      },
      ({ rows, next, total }) => {
        this.total.set(total ?? null);
        this.rows.set(rows);
        this.next.set(next);
      },
    );
  }

  protected rowLink(row: Row) {
    if (this.verificationMode) return ['/account/owner/properties', row.target, 'verification'];
    if (this.kind === 'renewals') return [this.workspace + '/listings', row.target];
    return [row.target];
  }

  protected filter(event: Event) {
    this.error.set(null);
    this.statusFilter.set((event.target as HTMLSelectElement).value);
    this.page.set(1);
  }

  protected propertyFilter(key: string, event: Event) {
    const value = (event.target as HTMLSelectElement).value;
    this.error.set(null);
    this.propertyFilters.update((filters) => {
      const next = { ...filters };
      if (value) next[key] = value;
      else delete next[key];
      return next;
    });
    this.page.set(1);
  }

  private load(
    page: number,
    status: string,
    language: string,
    _contactRevision = 0,
  ): Observable<{ rows: Row[]; next: boolean; total?: number }> {
    void _contactRevision;
    switch (this.kind) {
      case 'properties':
        return this.api.properties(page, this.propertyFilters()).pipe(
          map((response) => ({
            rows: response.data.map((property) => this.propertyRow(property, language)),
            next: !!response.next_page_url,
          })),
        );
      case 'listings':
        return forkJoin([this.api.listings(page, status), this.api.references('currencies')]).pipe(
          map(([response, currencies]) => ({
            rows: response.data.map((listing) => this.listingRow(listing, currencies)),
            next: !!response.links.next,
          })),
        );
      case 'renewals':
        return (
          this.scopeId
            ? this.organizations.renewals(this.scopeId, page, status)
            : this.api.renewals(page, status)
        ).pipe(
          map((response) => ({
            rows: response.data.map((record) => this.renewalRow(record)),
            next: !!response.next_page_url,
            total: 'total' in response ? Number(response.total) : undefined,
          })),
        );
      case 'contacts':
        if (this.organizationMode) {
          this.rows.set([]);
          this.next.set(false);
          this.error.set(null);
        }
        const organization = this.organizationMode
          ? this.auth.context()?.organization.id
          : undefined;
        if (this.organizationMode && !organization) return of({ rows: [], next: false });
        const contacts: Observable<{
          data: Contact[];
          links: { next: string | null };
          meta?: { total: number };
        }> = organization
          ? this.organizations.contacts(organization, page, status)
          : this.api.contacts(page, status);
        return contacts.pipe(
          map((response) => ({
            rows: response.data.map((record) => this.contactRow(record, language)),
            total: response.meta?.total,
            next: !!response.links.next,
          })),
        );
    }
  }

  private propertyRow(property: PropertySummary, language: string): Row {
    const type = this.types().find((entry) => entry.id === property.property_type_id);
    return {
      id: property.id,
      target: property.id,
      title: type ? this.name(type) : this.tr('عقار', 'Property'),
      status: property.availability_status ?? '—',
      details: [
        property.total_area ? property.total_area + (language === 'ar' ? ' م²' : ' m²') : '',
        property.location ? this.name(property.location) : '',
        property.id,
      ]
        .filter(Boolean)
        .join(' · '),
      photo: property.cover_id ? this.api.thumbnail(property.id, property.cover_id) : undefined,
      verification: property.verification_status,
    };
  }

  private listingRow(listing: Listing, currencies: Reference[]): Row {
    const code =
      currencies.find((currency) => currency.id === listing.currency_id)?.code ??
      listing.currency_id;
    return {
      id: listing.id,
      target: listing.id,
      title: listing.title,
      status: effectiveStatus(listing),
      details:
        listing.price +
        ' ' +
        code +
        ' · ' +
        ownerLabel(listing.purpose, this.locale.current()) +
        ' · ' +
        listing.property_id,
      date: listing.published_at,
      expires: listing.expires_at,
      photo:
        listing.cover_id && listing.publicly_visible && effectiveStatus(listing) === 'published'
          ? '/api/v1/listings/' +
            encodeURIComponent(listing.slug) +
            '/media/' +
            encodeURIComponent(listing.cover_id) +
            '/thumbnail'
          : undefined,
      review: listing.latest_review,
      renewal: listing.latest_renewal,
    };
  }

  private renewalRow(renewal: Renewal): Row {
    return {
      id: renewal.id,
      target: renewal.listing_id,
      title: this.tr('إعلان', 'Listing') + ' #' + renewal.listing_id,
      status: renewal.status,
      date: renewal.requested_at,
      expires: renewal.new_expires_at ?? renewal.previous_expires_at,
      reason: renewal.status === 'rejected' ? renewal.reason : null,
    };
  }

  private contactRow(contact: Contact, language: string): Row {
    return {
      id: contact.id,
      target: contact.id,
      title: this.tr('طلب', 'Request') + ' #' + contact.id,
      status: contact.status,
      decision: contact.decision,
      details:
        this.tr('إعلان', 'Listing') +
        ' #' +
        contact.listing_id +
        ' · ' +
        ownerLabel(contact.contact_method, language),
      date: contact.created_at,
    };
  }
}

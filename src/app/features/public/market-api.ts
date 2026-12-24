import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { EMPTY, expand, forkJoin, map, reduce, shareReplay } from 'rxjs';
import { Envelope, requireSafeIds } from '../../core/api/models';
import {
  Amenity,
  AttributeDefinition,
  Bounds,
  CatalogEntry,
  Currency,
  Location,
  MarkerPage,
  Page,
  PublicListing,
  slugPattern,
  WireMarkerPage,
} from './market.models';

type Query = Record<string, string | readonly string[]>;
const base = '/api/v1';

@Injectable({ providedIn: 'root' })
export class MarketApi {
  private readonly http = inject(HttpClient);

  listings(query: Query) {
    return this.get<Page<PublicListing>>('/listings', query).pipe(
      map((page) => {
        page.data.forEach((listing) => this.checkListing(listing));
        return page;
      }),
    );
  }

  details(slug: string) {
    if (!slugPattern.test(slug)) throw new Error('Invalid public listing slug');
    return this.get<Envelope<PublicListing>>(`/listings/${slug}`).pipe(
      map(({ data }) => {
        this.checkListing(data);
        return data;
      }),
    );
  }

  markers(query: Query, bounds: Bounds) {
    const bbox = Object.fromEntries(
      Object.entries(bounds).map(([key, value]) => [key, value.toFixed(7)]),
    );
    return this.get<WireMarkerPage>('/listings/map', { ...query, ...bbox }).pipe(
      map((page): MarkerPage => ({
        ...page,
        data: page.data.flatMap((marker) => {
          requireSafeIds(marker.id, marker.currency_id, marker.property_type_id);
          const latitude = parseCoordinate(marker.public_latitude);
          const longitude = parseCoordinate(marker.public_longitude);
          const inside =
            slugPattern.test(marker.slug) &&
            latitude >= bounds.south &&
            latitude <= bounds.north &&
            longitude >= bounds.west &&
            longitude <= bounds.east;
          return inside
            ? [{ ...marker, public_latitude: latitude, public_longitude: longitude }]
            : [];
        }),
      })),
    );
  }

  readonly propertyTypes = this.catalog<CatalogEntry>('/property-types');
  readonly countries = this.catalog<CatalogEntry>('/countries');
  readonly currencies = this.catalog<Currency>('/currencies');
  readonly amenities = this.catalog<Amenity>('/amenities');
  readonly locations = this.locationsPage(1).pipe(
    expand((page) =>
      page.links.next && page.meta.current_page < 10000
        ? this.locationsPage(page.meta.current_page + 1)
        : EMPTY,
    ),
    reduce((entries, page) => [...entries, ...page.data], [] as readonly Location[]),
    shareReplay({ bufferSize: 1, refCount: true }),
  );
  readonly displayCatalog = forkJoin({
    types: this.propertyTypes,
    locations: this.locations,
    currencies: this.currencies,
  });

  attributes(type: number) {
    requireSafeIds(type);
    return this.catalog<AttributeDefinition>(`/property-types/${type}/attributes`).pipe(
      map((entries) => {
        for (const entry of entries) entry.options.forEach((option) => requireSafeIds(option.id));
        return entries.filter((entry) => entry.is_filterable);
      }),
    );
  }

  private locationsPage(page: number) {
    return this.get<Page<Location>>('/locations', { page: String(page), per_page: '100' }).pipe(
      map((result) => {
        result.data.forEach((location) => requireSafeIds(location.country_id));
        return result;
      }),
    );
  }

  private catalog<T extends CatalogEntry>(path: string) {
    return this.get<Envelope<readonly T[]>>(path).pipe(
      map(({ data }) => {
        data.forEach((item) => requireSafeIds(item.id));
        return data;
      }),
      shareReplay({ bufferSize: 1, refCount: true }),
    );
  }

  private get<T>(path: string, query: Query = {}) {
    return this.http.get<T>(base + path, {
      headers: { Accept: 'application/json' },
      params: new HttpParams({ fromObject: query }),
      transferCache: false,
    });
  }

  private checkListing(listing: PublicListing) {
    requireSafeIds(listing.id, listing.currency_id);
    if (listing.property_type_id != null) requireSafeIds(listing.property_type_id);
    if (!slugPattern.test(listing.slug)) throw new Error('Invalid public listing slug');
  }
}

function parseCoordinate(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  return typeof value === 'string' && /^-?\d{1,3}(?:\.\d{1,12})?$/.test(value)
    ? Number(value)
    : NaN;
}

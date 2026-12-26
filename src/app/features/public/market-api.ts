import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { forkJoin, map, Observable, of, shareReplay, switchMap, throwError } from 'rxjs';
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
  publicCoordinate,
  PublicListing,
  slugPattern,
  WireMarkerPage,
} from './market.models';

type Query = Record<string, string | readonly string[]>;
const base = '/api/v1';

@Injectable({ providedIn: 'root' })
export class MarketApi {
  private readonly http = inject(HttpClient);
  private lastAttributeRequest?: { type: number; response: Observable<AttributeDefinition[]> };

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
        if (data.slug !== slug) throw new Error('Mismatched public listing');
        return data;
      }),
    );
  }

  markers(query: Query, bounds: Bounds) {
    if (
      ![bounds.north, bounds.south, bounds.east, bounds.west].every(Number.isFinite) ||
      bounds.north > 90 ||
      bounds.south < -90 ||
      bounds.east > 180 ||
      bounds.west < -180 ||
      Number(bounds.north.toFixed(7)) <= Number(bounds.south.toFixed(7)) ||
      Number(bounds.east.toFixed(7)) <= Number(bounds.west.toFixed(7))
    ) {
      return throwError(() => new Error('Invalid public map bounds'));
    }
    const bbox = Object.fromEntries(
      Object.entries(bounds).map(([key, value]) => [key, value.toFixed(7)]),
    );
    return this.get<WireMarkerPage>('/listings/map', { ...query, ...bbox }).pipe(
      map((page): MarkerPage => ({
        ...page,
        data: page.data.flatMap((marker) => {
          requireSafeIds(marker.id, marker.currency_id, marker.property_type_id);
          const latitude = publicCoordinate(marker.public_latitude, 90);
          const longitude = publicCoordinate(marker.public_longitude, 180);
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
  private readonly firstLocations = this.fetchLocations(1, '').pipe(
    shareReplay({ bufferSize: 1, refCount: true }),
  );
  readonly locations = this.firstLocations.pipe(map((page) => page.data));
  readonly governorates = this.countries.pipe(
    switchMap((countries) => {
      const syria = countries.find((country) => country.code === 'SY');
      return syria
        ? this.fetchLocations(1, String(syria.id), '', 'governorate').pipe(map((page) => page.data))
        : of([]);
    }),
    shareReplay({ bufferSize: 1, refCount: true }),
  );
  readonly displayCatalog = forkJoin({
    types: this.propertyTypes,
    locations: this.locations,
    currencies: this.currencies,
  });

  attributes(type: number) {
    requireSafeIds(type);
    if (this.lastAttributeRequest?.type === type) return this.lastAttributeRequest.response;
    const response = this.catalog<AttributeDefinition>(`/property-types/${type}/attributes`).pipe(
      map((entries) => {
        for (const entry of entries) entry.options.forEach((option) => requireSafeIds(option.id));
        return entries.filter((entry) => entry.is_filterable);
      }),
    );
    this.lastAttributeRequest = { type, response };
    return response;
  }

  locationPage(page: number, country: string, parent = '') {
    return page === 1 && !country && !parent
      ? this.firstLocations
      : this.fetchLocations(page, country, parent);
  }

  private fetchLocations(page: number, country: string, parent = '', type = '') {
    return this.get<Page<Location>>('/locations', {
      page: String(page),
      per_page: '100',
      ...(country ? { country_id: country } : {}),
      ...(parent ? { parent_id: parent } : {}),
      ...(type ? { type } : {}),
    }).pipe(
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
      timeout: 15000,
      transferCache: false,
    });
  }

  private checkListing(listing: PublicListing) {
    requireSafeIds(listing.id, listing.currency_id);
    if (listing.property_type_id != null) requireSafeIds(listing.property_type_id);
    if (!slugPattern.test(listing.slug)) throw new Error('Invalid public listing slug');
  }
}

import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { convertToParamMap, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { firstValueFrom } from 'rxjs';
import { vi } from 'vitest';
import { routes } from '../../app.routes';
import { MarketApi } from './market-api';
import { AttributeDefinition, formatDecimal, ListingMedia, mediaPath } from './market.models';
import { attributeValue } from './search-form';
import { readSearch, searchError, searchQuery } from './search-state';

const ids = ['01a27487-7116-719d-bbb1-ee427ca2e63b', '01a27487-711c-70d9-afa3-08f28982c536'];
const definition: AttributeDefinition = {
  id: 1,
  code: 'example',
  name_ar: 'مثال',
  name_en: 'Example',
  data_type: 'boolean',
  unit: null,
  is_filterable: true,
  min_value: null,
  max_value: null,
  options: [],
};
const listing = {
  id: 1,
  slug: 'fixture',
  title: '<script>Listing</script>',
  purpose: 'sale',
  currency_id: 1,
  property_id: ids[0],
  location_id: null,
  property_type_id: null,
  price: '12345.60',
  is_negotiable: false,
  rental_period: null,
  total_area: null,
  published_at: '2026-01-02T00:00:00Z',
  expires_at: null,
  media: [],
};

describe('Phase 14 public contract', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    }),
  );

  function catalogs(http: HttpTestingController) {
    for (const endpoint of [
      'locations',
      'property-types',
      'currencies',
      'countries',
      'amenities',
    ]) {
      for (const req of http.match((request) => request.url === '/api/v1/' + endpoint))
        req.flush({
          data: [],
          links: { next: null },
          meta: { current_page: 1 },
        });
    }
  }

  it('round-trips approved URL filters and strips pagination from the map query', () => {
    const criteria = [{ attribute_id: 1, operator: 'eq', value: false }];
    const state = readSearch(
      convertToParamMap({
        purpose: 'rent',
        currency_id: '2',
        property_type_id: '1',
        rental_period: 'monthly',
        min_price: '100.20',
        sort: 'price_asc',
        page: '7',
        'location_ids[]': ids,
        'amenity_ids[]': ['1', '2'],
        attributes: JSON.stringify(criteria),
        private_latitude: '12',
      }),
    );
    expect(searchError(state)).toBeNull();
    expect(state.attributes).toEqual(criteria);
    expect(readSearch(convertToParamMap(searchQuery(state)))).toEqual(state);
    expect(searchQuery(state, 'list')).toMatchObject({
      page: '7',
      per_page: '12',
      'location_ids[]': ids,
    });
    expect(searchQuery(state, 'map')).not.toHaveProperty('page');
    expect(searchQuery(state)).not.toHaveProperty('private_latitude');
  });

  it('validates exact ranges, price context and typed attributes', () => {
    expect(
      searchError(
        readSearch(convertToParamMap({ min_area: '999999999999.02', max_area: '999999999999.01' })),
      ),
    ).toBe('invalidRange');
    expect(
      searchError(
        readSearch(convertToParamMap({ purpose: 'rent', min_price: '10', currency_id: '1' })),
      ),
    ).toBe('priceContext');
    expect(
      attributeValue(definition, { operator: 'eq', value: 'false', upper: '', optionIds: [] }),
    ).toBe(false);
    expect(
      attributeValue(
        { ...definition, data_type: 'integer' },
        { operator: 'eq', value: '0', upper: '', optionIds: [] },
      ),
    ).toBe(0);
    expect(
      attributeValue(
        { ...definition, data_type: 'decimal' },
        { operator: 'between', value: '1.001', upper: '1.002', optionIds: [] },
      ),
    ).toEqual({ min: '1.001', max: '1.002' });
    expect(() =>
      attributeValue(
        { ...definition, data_type: 'integer' },
        { operator: 'eq', value: '9007199254740992', upper: '', optionIds: [] },
      ),
    ).toThrow();
  });

  it('keeps the governorate in the URL and sends only the effective location to both APIs', () => {
    const governorate = readSearch(convertToParamMap({ governorate: ids[0] }));
    expect(searchQuery(governorate)).toEqual({ governorate: ids[0] });
    expect(searchQuery(governorate, 'map')).toEqual({ 'location_ids[]': [ids[0]] });
    const descendant = { ...governorate, location_ids: [ids[1]] };
    expect(readSearch(convertToParamMap(searchQuery(descendant)))).toEqual(descendant);
    expect(searchQuery(descendant, 'list')).toEqual({ 'location_ids[]': [ids[1]], per_page: '12' });
  });

  it('drops malformed URL operands while preserving false, zero and valid option lists', () => {
    const criteria = [
      { attribute_id: 1, operator: 'eq', value: false },
      { attribute_id: 2, operator: 'eq', value: 0 },
      { attribute_id: 3, operator: 'in', value: [2, 7] },
    ];
    const state = readSearch(
      convertToParamMap({
        property_type_id: '1',
        attributes: JSON.stringify([
          ...criteria,
          { attribute_id: 4, operator: 'in', value: [1, 1] },
          { attribute_id: 5, operator: 'between', value: { min: '2.01' } },
          { attribute_id: 6, operator: 'eq', value: null },
          { attribute_id: 7, operator: 'in', value: [9007199254740992] },
        ]),
      }),
    );
    expect(state.attributes).toEqual(criteria);
  });

  it('shares the first location page without prefetching the rest of the catalog', async () => {
    const api = TestBed.inject(MarketApi);
    const http = TestBed.inject(HttpTestingController);
    const labels = firstValueFrom(api.locations);
    const picker = firstValueFrom(api.locationPage(1, ''));
    const first = http.expectOne((request) => request.url === '/api/v1/locations');
    first.flush({
      data: [],
      links: { next: 'https://example.test/?page=2' },
      meta: { current_page: 1 },
    });
    expect(await labels).toEqual([]);
    expect((await picker).links.next).toBeTruthy();
    http.verify();

    const requested = firstValueFrom(api.locationPage(2, '1'));
    const second = http.expectOne((request) => request.url === '/api/v1/locations');
    expect(second.request.params.get('page')).toBe('2');
    expect(second.request.params.get('country_id')).toBe('1');
    second.flush({ data: [], links: { next: null }, meta: { current_page: 2 } });
    expect((await requested).meta.current_page).toBe(2);
    http.verify();
  });

  it('formats a price beyond safe-number precision and restricts media to the exact public variant', () => {
    expect(formatDecimal('900719925474099312.05', 'en')).toBe('900,719,925,474,099,312.05');
    const exact = '/api/v1/listings/fixture/media/' + ids[0] + '/display';
    const media: ListingMedia = {
      id: ids[0],
      url: exact,
      thumbnail_url: '//untrusted.example/test.jpg',
      alt_text: null,
      width: 900,
      height: 600,
      is_cover: true,
      sort_order: 0,
    };
    expect(mediaPath('fixture', media, 'display')).toBe(exact);
    expect(mediaPath('fixture', media, 'thumbnail')).toBeNull();
    expect(mediaPath('other', media, 'display')).toBeNull();
  });

  it('preserves Laravel pagination and sends bracketed multi-value parameters', async () => {
    const api = TestBed.inject(MarketApi);
    const http = TestBed.inject(HttpTestingController);
    const response = firstValueFrom(api.listings({ 'location_ids[]': ids, page: '2' }));
    const request = http.expectOne((req) => req.url === '/api/v1/listings');
    expect(request.request.params.getAll('location_ids[]')).toEqual(ids);
    expect(request.request.params.get('page')).toBe('2');
    request.flush({
      data: [listing],
      links: { prev: '/pagination', next: null },
      meta: { current_page: 2, per_page: 12, from: 13, to: 13 },
    });
    expect((await response).meta.current_page).toBe(2);
    http.verify();
  });

  it('cancels the previous listing request on a URL change', async () => {
    const harness = await RouterTestingHarness.create('/listings?keyword=one');
    const http = TestBed.inject(HttpTestingController);
    const first = await vi.waitFor(() =>
      http.expectOne((req) => req.params.get('keyword') === 'one'),
    );
    await harness.navigateByUrl('/listings?keyword=two');
    const second = await vi.waitFor(() =>
      http.expectOne((req) => req.params.get('keyword') === 'two'),
    );
    expect(first.cancelled).toBe(true);
    second.flush({ data: [], links: { next: null, prev: null }, meta: { current_page: 1 } });
    catalogs(http);
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('لا توجد عقارات');
    http.verify();
  });

  it('shows only public fields and removes a listing from the page on an expired response', async () => {
    const harness = await RouterTestingHarness.create('/listings/fixture');
    const http = TestBed.inject(HttpTestingController);
    const req = await vi.waitFor(() => http.expectOne('/api/v1/listings/fixture'));
    req.flush({
      data: {
        ...listing,
        description: '<img src=x onerror=alert(1)>',
        private_latitude: 32,
        advertiser_email: 'private@example.test',
      },
    });
    catalogs(http);
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain(
      '<script>Listing</script>',
    );
    expect(harness.routeNativeElement?.querySelector('script')).toBeNull();
    expect(harness.routeNativeElement?.textContent).not.toContain('private@example.test');
    await harness.navigateByUrl('/listings/unavailable');
    const missing = await vi.waitFor(() => http.expectOne('/api/v1/listings/unavailable'));
    missing.flush({}, { status: 404, statusText: 'Not Found' });
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('غير متاح');
    expect(harness.routeNativeElement?.textContent).not.toContain('Listing</script>');
    http.verify();
  });

  it('shows no stale detail or index metadata when a returned listing has expired', async () => {
    const harness = await RouterTestingHarness.create('/listings/fixture');
    const http = TestBed.inject(HttpTestingController);
    const req = await vi.waitFor(() => http.expectOne('/api/v1/listings/fixture'));
    req.flush({ data: { ...listing, expires_at: '2000-01-01T00:00:00Z' } });
    catalogs(http);
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('غير متاح');
    expect(harness.routeNativeElement?.textContent).not.toContain('Listing</script>');
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'noindex,follow',
    );
    http.verify();
  });

  it('withdraws an open listing when Laravel reports it is no longer public', async () => {
    const harness = await RouterTestingHarness.create('/listings/fixture');
    const http = TestBed.inject(HttpTestingController);
    const initial = await vi.waitFor(() => http.expectOne('/api/v1/listings/fixture'));
    initial.flush({ data: listing });
    catalogs(http);
    harness.detectChanges();
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
    try {
      document.dispatchEvent(new Event('visibilitychange'));
      const revalidated = await vi.waitFor(() => http.expectOne('/api/v1/listings/fixture'));
      revalidated.flush({}, { status: 404, statusText: 'Not Found' });
      harness.detectChanges();
      expect(harness.routeNativeElement?.textContent).toContain('غير متاح');
      expect(document.querySelector('#market-structured-data')).toBeNull();
    } finally {
      visibility.mockRestore();
    }
    http.verify();
  });

  it('requests bounds and preserves truncation while discarding invalid public coordinates', async () => {
    const api = TestBed.inject(MarketApi);
    const http = TestBed.inject(HttpTestingController);
    const response = firstValueFrom(
      api.markers({ purpose: 'sale' }, { north: 36.1, south: 33, east: 39, west: 35 }),
    );
    const request = http.expectOne((req) => req.url === '/api/v1/listings/map');
    expect(request.request.params.get('north')).toBe('36.1000000');
    expect(request.request.params.get('purpose')).toBe('sale');
    request.flush({
      data: [
        { ...listing, property_type_id: 1, public_latitude: '34.00', public_longitude: '36.00' },
        { ...listing, id: 2, property_type_id: 1, public_latitude: null, public_longitude: 36 },
      ],
      meta: { truncated: true, limit: 100 },
    });
    const data = await response;
    expect(data.data.map((marker) => marker.id)).toEqual([1]);
    expect(data.data[0].public_latitude).toBe(34);
    expect(data.meta.truncated).toBe(true);
    http.verify();
  });

  it('rejects bounds that collapse when serialized or exceed geographic limits', async () => {
    const api = TestBed.inject(MarketApi);
    const http = TestBed.inject(HttpTestingController);
    await expect(
      firstValueFrom(api.markers({}, { north: 34.000000001, south: 34, east: 38, west: 35 })),
    ).rejects.toThrow('Invalid public map bounds');
    await expect(
      firstValueFrom(api.markers({}, { north: 91, south: 34, east: 38, west: 35 })),
    ).rejects.toThrow('Invalid public map bounds');
    http.verify();
  });
});

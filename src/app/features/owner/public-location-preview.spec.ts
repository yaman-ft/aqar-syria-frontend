import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Locale } from '../../core/locale';
import type { Property } from './owner-api';
import { describe, expect, it } from 'vitest';
import { publicCoordinate } from '../public/market.models';
import { PublicLocationPreview, publicCenter } from './public-location-preview';

describe('owner public location preview', () => {
  it('uses the authorized decimal strings in Leaflet latitude-longitude order', () => {
    expect(
      publicCenter({
        location_visibility: 'approximate',
        public_latitude: '33.51',
        public_longitude: '36.29',
      }),
    ).toEqual([33.51, 36.29]);
    expect(
      publicCenter({
        location_visibility: 'approximate',
        public_latitude: '0.00',
        public_longitude: '0.00',
      }),
    ).toEqual([0, 0]);
  });

  it('suppresses disabled, absent, malformed and out-of-range points', () => {
    expect(
      publicCenter({
        location_visibility: 'private',
        public_latitude: '33.51',
        public_longitude: '36.29',
      }),
    ).toBeNull();
    expect(
      publicCenter({ location_visibility: 'approximate', public_longitude: '36.29' }),
    ).toBeNull();
    expect(
      publicCenter({
        location_visibility: 'approximate',
        public_latitude: ' ',
        public_longitude: '36.29',
      }),
    ).toBeNull();
    expect(
      publicCenter({
        location_visibility: 'approximate',
        public_latitude: '91',
        public_longitude: '36.29',
      }),
    ).toBeNull();
  });
});

describe('public coordinate parsing', () => {
  it.each([
    null,
    undefined,
    '',
    '  ',
    'NaN',
    'Infinity',
    NaN,
    Infinity,
    -Infinity,
    90.01,
    '-90.01',
  ])('rejects %s as a latitude', (value) => expect(publicCoordinate(value, 90)).toBeNaN());
  it('accepts JSON numbers and serialized decimals, including zero and the longitude limits', () => {
    expect(publicCoordinate(0, 90)).toBe(0);
    expect(publicCoordinate('33.51', 90)).toBe(33.51);
    expect(publicCoordinate(-180, 180)).toBe(-180);
    expect(publicCoordinate('180.00', 180)).toBe(180);
    expect(publicCoordinate('180.01', 180)).toBeNaN();
  });
});

describe('saved public location diagnosis', () => {
  const property: Property = {
    id: '00000000-0000-0000-0000-000000000001',
    property_type_id: 6,
    organization_id: null,
    location_id: '00000000-0000-0000-0000-000000000002',
    total_area: '120',
    net_area: null,
    private_address: null,
    private_latitude: '33.521234',
    private_longitude: '36.281234',
    location_visibility: 'approximate',
    availability_status: 'available',
    attributes: [],
    amenity_ids: [],
    location_trail: [],
    media_limits: { max_images: 5, max_kibibytes: 1024 },
  };

  it.each([
    [{ location_visibility: 'private', public_location_status: 'private' }, 'no map marker'],
    [{ public_location_status: 'missing_trusted_center' }, 'no trusted public center'],
  ] as const)('shows a correction or privacy explanation for %o', async (changes, explanation) => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    TestBed.inject(Locale).setLanguage('en');
    const fixture = TestBed.createComponent(PublicLocationPreview);
    fixture.componentRef.setInput('property', { ...property, ...changes });
    fixture.componentRef.setInput('showEdit', true);
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    expect(host.textContent).toContain(explanation);
    expect(host.textContent).not.toContain(property.private_latitude);
    expect(host.querySelector('app-map-canvas')).toBeNull();
    expect(host.querySelector('a')?.href).toContain('/edit?location=true');
    TestBed.inject(Locale).setLanguage('ar');
  });
});

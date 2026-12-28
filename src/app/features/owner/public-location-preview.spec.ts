import { describe, expect, it } from 'vitest';
import { publicCenter } from './public-location-preview';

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

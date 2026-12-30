import { describe, expect, it } from 'vitest';
import { canBrowseLocation, locationLevelLabel } from './location-hierarchy';
import type { Location } from './market.models';

describe('geographic hierarchy contract', () => {
  it('keeps source-supported lower levels navigable and terminal records selectable', () => {
    const level = (location_type: Location['location_type']) => ({ location_type });
    expect(canBrowseLocation(level('governorate'))).toBe(true);
    expect(canBrowseLocation(level('district'))).toBe(true);
    expect(canBrowseLocation(level('subdistrict'))).toBe(true);
    expect(canBrowseLocation(level('city'))).toBe(true);
    expect(canBrowseLocation(level('neighborhood'))).toBe(false);
    expect(canBrowseLocation(level('locality'))).toBe(false);
  });

  it('provides bilingual labels for every API level', () => {
    expect(locationLevelLabel('subdistrict', 'ar')).toBe('الناحية');
    expect(locationLevelLabel('village', 'en')).toBe('Village');
    expect(locationLevelLabel('locality', 'ar')).toBe('التجمع السكاني');
  });
});

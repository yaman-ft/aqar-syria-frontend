import { Location, LocationType } from './market.models';

const terminalTypes: readonly LocationType[] = ['neighborhood', 'locality'];

export function canBrowseLocation(location: Pick<Location, 'location_type'>): boolean {
  return !terminalTypes.includes(location.location_type);
}

export function locationLevelLabel(type: LocationType, language: 'ar' | 'en'): string {
  const labels: Record<LocationType, [string, string]> = {
    country: ['الدولة', 'Country'],
    governorate: ['المحافظة', 'Governorate'],
    district: ['المنطقة', 'District'],
    subdistrict: ['الناحية', 'Subdistrict'],
    city: ['المدينة', 'City'],
    town: ['البلدة', 'Town'],
    village: ['القرية', 'Village'],
    neighborhood: ['الحي', 'Neighborhood'],
    locality: ['التجمع السكاني', 'Locality'],
  };
  return labels[type][language === 'ar' ? 0 : 1];
}

import { Listing } from '../../core/api/models';

export interface CatalogEntry<I = number> {
  id: I;
  code: string;
  name_ar: string;
  name_en: string;
}
export interface Location extends CatalogEntry<string> {
  country_id: number;
  parent_id: string | null;
  location_type: LocationType;
  requires_client_confirmation?: boolean;
}
export const locationTypes = [
  'country',
  'governorate',
  'district',
  'subdistrict',
  'city',
  'town',
  'village',
  'neighborhood',
  'locality',
] as const;
export type LocationType = (typeof locationTypes)[number];
export interface Currency extends CatalogEntry {
  symbol: string;
  decimal_places: number;
}
export interface Amenity extends CatalogEntry {
  category: string;
}
export type AttributeType =
  'integer' | 'decimal' | 'boolean' | 'text' | 'date' | 'single_select' | 'multi_select';
export interface AttributeDefinition extends CatalogEntry {
  data_type: AttributeType;
  unit: string | null;
  is_filterable: boolean;
  min_value: string | null;
  max_value: string | null;
  options: readonly CatalogEntry[];
}
export interface ListingMedia {
  id: string;
  alt_text: string | null;
  is_cover: boolean;
  sort_order: number;
  width: number | null;
  height: number | null;
  url: string;
  thumbnail_url: string;
}
export interface PublicListing extends Listing {
  purpose: 'sale' | 'rent';
  property_type_id: number | null;
  location_id: string | null;
  total_area: string | null;
  rental_period: string | null;
  is_negotiable: boolean;
  published_at: string;
  expires_at: string | null;
  media: readonly ListingMedia[];
  public_latitude?: string | number;
  public_longitude?: string | number;
}
export interface Page<T> {
  data: readonly T[];
  links: { first: string | null; last: string | null; prev: string | null; next: string | null };
  meta: {
    current_page: number;
    per_page: number;
    from: number | null;
    to: number | null;
    last_page?: number;
    total?: number;
  };
}
export interface MapMarker {
  cover_image?: ListingMedia | null;
  id: number;
  slug: string;
  price: string;
  currency_id: number;
  property_type_id: number;
  purpose: 'sale' | 'rent';
  rental_period: string | null;
  public_latitude: number;
  public_longitude: number;
}
export interface MarkerPage {
  data: readonly MapMarker[];
  meta: { limit: number; truncated: boolean };
}
export interface WireMarkerPage extends Omit<MarkerPage, 'data'> {
  data: readonly (Omit<MapMarker, 'public_latitude' | 'public_longitude'> & {
    public_latitude: string | number;
    public_longitude: string | number;
  })[];
}
export interface Bounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export const slugPattern = /^[a-z0-9-]{1,160}$/;
export const uuidPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

export function publicCoordinate(value: unknown, limit: number): number {
  const coordinate =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && /^-?\d{1,3}(?:\.\d{1,12})?$/.test(value)
        ? Number(value)
        : NaN;
  return Math.abs(coordinate) <= limit ? coordinate : NaN;
}

export function mediaPath(slug: string, media: ListingMedia, variant: 'thumbnail' | 'display') {
  if (!slugPattern.test(slug) || !uuidPattern.test(media.id)) return null;
  const path = variant === 'thumbnail' ? media.thumbnail_url : media.url;
  return path === `/api/v1/listings/${slug}/media/${media.id}/${variant}` ? path : null;
}

export function formatDecimal(value: string, locale: 'ar' | 'en'): string {
  if (!/^\d+(?:\.\d+)?$/.test(value)) return '';
  const [whole, fraction] = value.split('.');
  const digits = new Intl.NumberFormat(locale);
  const number = digits.format(BigInt(whole));
  if (!fraction) return number;
  const separator = digits.formatToParts(1.1).find((part) => part.type === 'decimal')?.value ?? '.';
  return (
    number + separator + Array.from(fraction, (digit) => digits.format(Number(digit))).join('')
  );
}

export function catalogName(
  entry: CatalogEntry<number | string> | undefined,
  language: 'ar' | 'en',
) {
  return entry && (language === 'ar' ? entry.name_ar : entry.name_en);
}

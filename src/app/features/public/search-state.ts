import { ParamMap } from '@angular/router';
import { uuidPattern } from './market.models';

export const sortOptions = [
  'newest',
  'oldest',
  'price_asc',
  'price_desc',
  'area_asc',
  'area_desc',
] as const;
export type Sort = (typeof sortOptions)[number];
export type AttributeOperator = 'eq' | 'gte' | 'lte' | 'between' | 'in';
export interface Criterion {
  attribute_id: number;
  operator: AttributeOperator;
  value: unknown;
}
export interface SearchState {
  purpose: '' | 'sale' | 'rent';
  keyword: string;
  property_type_id: string;
  country_id: string;
  governorate: string;
  location_ids: string[];
  currency_id: string;
  min_price: string;
  max_price: string;
  rental_period: string;
  min_area: string;
  max_area: string;
  amenity_ids: string[];
  attributes: Criterion[];
  sort: Sort;
  page: number;
  per_page: number;
}
const scalarKeys = [
  'purpose',
  'keyword',
  'property_type_id',
  'country_id',
  'currency_id',
  'min_price',
  'max_price',
  'rental_period',
  'min_area',
  'max_area',
  'sort',
] as const;
const decimal = /^\d{1,12}(?:\.\d{1,2})?$/;
const uuid = (value: string) => uuidPattern.test(value);
export const safeId = (value: string) =>
  /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value));
const unique = (values: string[]) => [...new Set(values)];

export function readSearch(params: ParamMap): SearchState {
  const purpose = params.get('purpose');
  const sort = sortOptions.find((value) => value === params.get('sort')) ?? 'newest';
  const string = (key: string) => params.get(key) ?? '';
  const id = (key: string) => (safeId(string(key)) ? string(key) : '');
  const number = (key: string, max: number, fallback: number) => {
    const raw = string(key);
    return safeId(raw) && Number(raw) <= max ? Number(raw) : fallback;
  };
  return {
    purpose: purpose === 'sale' || purpose === 'rent' ? purpose : '',
    keyword: string('keyword').trim().slice(0, 100),
    property_type_id: id('property_type_id'),
    country_id: id('country_id'),
    governorate: uuid(string('governorate')) ? string('governorate').toLowerCase() : '',
    location_ids: unique(
      [...params.getAll('location_ids[]'), ...params.getAll('location_id')]
        .filter(uuid)
        .map((value) => value.toLowerCase()),
    ).slice(0, 12),
    currency_id: id('currency_id'),
    min_price: string('min_price'),
    max_price: string('max_price'),
    rental_period: string('rental_period').trim().slice(0, 50),
    min_area: string('min_area'),
    max_area: string('max_area'),
    amenity_ids: unique(params.getAll('amenity_ids[]').filter(safeId)).slice(0, 20),
    attributes: id('property_type_id') ? readAttributes(string('attributes')) : [],
    sort,
    page: number('page', 10000, 1),
    per_page: number('per_page', 50, 12),
  };
}

function readAttributes(json: string): Criterion[] {
  try {
    if (!json || new TextEncoder().encode(json).length > 8192) return [];
    const value: unknown = JSON.parse(json);
    if (!Array.isArray(value) || value.length > 12) return [];
    const seen = new Set<number>();
    return value
      .filter((row): row is Criterion => {
        if (
          !row ||
          !safeId(String(row.attribute_id)) ||
          typeof row.attribute_id !== 'number' ||
          !['eq', 'gte', 'lte', 'between', 'in'].includes(row.operator) ||
          !Object.hasOwn(row, 'value') ||
          !validOperand(row.operator, row.value) ||
          seen.has(row.attribute_id)
        )
          return false;
        seen.add(row.attribute_id);
        return true;
      })
      .map(({ attribute_id, operator, value }) => ({ attribute_id, operator, value }));
  } catch {
    return [];
  }
}

function validOperand(operator: AttributeOperator, value: unknown): boolean {
  const scalar = (operand: unknown) =>
    (typeof operand === 'string' && operand.trim() !== '' && !operand.includes('\0')) ||
    typeof operand === 'boolean' ||
    (typeof operand === 'number' &&
      Number.isFinite(operand) &&
      Math.abs(operand) <= Number.MAX_SAFE_INTEGER);
  if (operator === 'in')
    return (
      Array.isArray(value) &&
      value.length > 0 &&
      value.length <= 100 &&
      new Set(value).size === value.length &&
      value.every((id) => typeof id === 'number' && safeId(String(id)))
    );
  if (operator === 'between')
    return (
      !!value &&
      typeof value === 'object' &&
      Object.keys(value).length === 2 &&
      'min' in value &&
      'max' in value &&
      typeof value.min !== 'boolean' &&
      typeof value.max !== 'boolean' &&
      scalar(value.min) &&
      scalar(value.max)
    );
  return scalar(value);
}

export function searchQuery(state: SearchState, mode: 'url' | 'list' | 'map' = 'url') {
  const query: Record<string, string | string[]> = {};
  for (const key of scalarKeys)
    if (state[key] && (key !== 'sort' || state.sort !== 'newest')) query[key] = state[key];
  if (state.governorate && mode === 'url') query['governorate'] = state.governorate;
  if (state.location_ids.length) query['location_ids[]'] = state.location_ids;
  else if (state.governorate && mode !== 'url') query['location_ids[]'] = [state.governorate];
  if (state.amenity_ids.length) query['amenity_ids[]'] = state.amenity_ids;
  if (state.attributes.length) query['attributes'] = JSON.stringify(state.attributes);
  if (mode !== 'map') {
    if (state.page !== 1) query['page'] = String(state.page);
    if (mode === 'list' || state.per_page !== 12) query['per_page'] = String(state.per_page);
  }
  return query;
}

export function searchError(state: SearchState) {
  if (state.keyword.includes('\0') || state.rental_period.includes('\0')) return 'invalid' as const;
  for (const [min, max] of [
    [state.min_price, state.max_price],
    [state.min_area, state.max_area],
  ]) {
    if (
      (min && !decimal.test(min)) ||
      (max && !decimal.test(max)) ||
      (min && max && cents(min) > cents(max))
    )
      return 'invalidRange' as const;
  }
  const comparesPrice = state.min_price || state.max_price || state.sort.startsWith('price_');
  if (
    (comparesPrice && !hasPriceContext(state)) ||
    (state.rental_period && state.purpose !== 'rent')
  )
    return 'priceContext' as const;
  if (new TextEncoder().encode(JSON.stringify(state.attributes)).length > 8192)
    return 'invalidAttributes' as const;
  return null;
}

export function hasPriceContext(state: SearchState) {
  return !!(
    state.currency_id &&
    state.purpose &&
    (state.purpose !== 'rent' || state.rental_period.trim())
  );
}

function cents(value: string) {
  const [whole, fraction = ''] = value.split('.');
  return BigInt(whole + fraction.padEnd(2, '0'));
}

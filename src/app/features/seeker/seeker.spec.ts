import { FormBuilder } from '@angular/forms';
import { authorizedReturn } from '../../core/auth/return-url';
import { AttributeDefinition } from '../public/market.models';
import {
  criterionPayload,
  criterionRow,
  decimalRange,
  operatorsFor,
  preferencePatch,
} from './preference-fields';
import { Preference } from './seeker-api';

const builder = new FormBuilder().nonNullable;
const definition = (type: AttributeDefinition['data_type']): AttributeDefinition => ({
  id: 8,
  code: 'example',
  name_ar: 'مثال',
  name_en: 'Example',
  data_type: type,
  unit: null,
  is_filterable: true,
  min_value: null,
  max_value: null,
  options: [{ id: 13, code: 'one', name_ar: 'واحد', name_en: 'One' }],
});

describe('Seeker preferences', () => {
  it('distinguishes omitted criteria from false and zero', () => {
    const boolean = definition('boolean');
    const flag = criterionRow(builder, boolean);
    expect(criterionPayload(boolean, flag)).toBeUndefined();
    flag.controls.value.setValue('false');
    flag.controls.importance.setValue('required');
    expect(criterionPayload(boolean, flag)).toEqual({
      attribute_id: 8,
      operator: 'eq',
      value: false,
      importance: 'required',
    });
    const integer = definition('integer');
    const number = criterionRow(builder, integer);
    number.controls.value.setValue('0');
    expect(criterionPayload(integer, number)?.value).toBe(0);
  });

  it('preserves decimal, date, text, and catalog option operands', () => {
    const decimal = definition('decimal');
    const decimalRow = criterionRow(builder, decimal, {
      attribute_id: 8,
      operator: 'between',
      value: { min: '0.001', max: '20.010' },
      importance: 'optional',
    });
    expect(criterionPayload(decimal, decimalRow)?.value).toEqual({ min: '0.001', max: '20.010' });
    for (const [type, value] of [
      ['date', '2028-02-29'],
      ['text', 'South-facing'],
      ['single_select', 13],
      ['multi_select', [13]],
    ] as const) {
      const catalog = definition(type);
      const operator = operatorsFor(type)[0];
      const row = criterionRow(builder, catalog, {
        attribute_id: 8,
        operator,
        value,
        importance: 'preferred',
      });
      expect(criterionPayload(catalog, row)?.value).toEqual(value);
    }
    const multi = criterionRow(builder, definition('multi_select'));
    multi.controls.optionIds.setValue(['17']);
    expect(() => criterionPayload(definition('multi_select'), multi)).toThrow();
    expect(operatorsFor('boolean')).toEqual(['eq']);
    expect(operatorsFor('multi_select')).toEqual(['in']);
  });

  it('keeps exact ordered decimal bounds and enforces the server precision', () => {
    expect(decimalRange('999999999999.98', '999999999999.99', 12)).toBe(true);
    expect(decimalRange('999999999999.99', '999999999999.98', 12)).toBe(false);
    expect(decimalRange('000.00', '0', 12)).toBe(true);
    expect(decimalRange('', '1.001', 12)).toBe(false);
    expect(decimalRange('', '10000000000', 10)).toBe(false);
  });

  it('sends updates and explicit clearing without resetting unrelated fields', () => {
    const original: Preference = {
      id: 3,
      is_default: true,
      name: 'Search',
      purpose: 'sale',
      property_type_id: 4,
      is_active: true,
      location_ids: ['first', 'second'],
      currency_id: 2,
      min_price: '100.00',
      max_price: null,
      min_area: null,
      max_area: null,
      move_in_date: null,
      notes: 'Kept',
      attributes: [],
      amenities: [],
    };
    const { id, is_default, ...draft } = original;
    expect(id).toBe(3);
    expect(is_default).toBe(true);
    expect(preferencePatch(original, draft)).toEqual({});
    expect(preferencePatch(original, { ...draft, min_price: null, currency_id: null })).toEqual({
      min_price: null,
      currency_id: null,
    });
    expect(preferencePatch(original, { ...draft, property_type_id: 6 })).toEqual({
      property_type_id: 6,
      attributes: [],
    });
  });
});

describe('Authorized login return paths', () => {
  it('allows public listing context and checks workspace capabilities', () => {
    expect(authorizedReturn('/listings/example?purpose=sale', () => false)).toBe(
      '/listings/example?purpose=sale',
    );
    expect(authorizedReturn('/account/seeker/preferences', () => false)).toBeNull();
    expect(
      authorizedReturn(
        '/account/seeker/preferences/42/edit',
        (role) => role === 'seeker_workspace',
      ),
    ).toBe('/account/seeker/preferences/42/edit');
    expect(
      authorizedReturn('/account/seeker/favorites', (role) => role === 'seeker_workspace'),
    ).toBeNull();
  });
  it('rejects external destinations and Laravel-owned routes', () => {
    for (const path of [
      '//example.com',
      '/\\example.com',
      '/admin',
      '/%2fexample.com',
      '/account/(aux:seeker)',
      '/listings/../../admin',
    ]) {
      expect(authorizedReturn(path, () => true)).toBeNull();
    }
  });
});

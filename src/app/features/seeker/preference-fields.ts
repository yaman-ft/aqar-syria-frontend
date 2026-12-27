import { FormControl, FormGroup, NonNullableFormBuilder } from '@angular/forms';
import { AttributeDefinition } from '../public/market.models';
import { attributeValue } from '../public/search-form';
import { AttributeOperator } from '../public/search-state';
import { Importance, Operand, Preference, PreferenceWrite } from './seeker-api';

export const importanceValues = ['required', 'preferred', 'optional'] as const;
export const importanceLabels = {
  required: 'importanceRequired',
  preferred: 'importancePreferred',
  optional: 'importanceOptional',
} as const;
export const operatorLabels = {
  eq: 'equals',
  gte: 'atLeast',
  lte: 'atMost',
  between: 'between',
  in: 'matches',
} as const;

export function operatorsFor(type: AttributeDefinition['data_type']): readonly AttributeOperator[] {
  switch (type) {
    case 'integer':
    case 'decimal':
    case 'date':
      return ['eq', 'gte', 'lte', 'between'];
    case 'single_select':
      return ['eq', 'in'];
    case 'multi_select':
      return ['in'];
    default:
      return ['eq'];
  }
}

export type CriterionRow = FormGroup<{
  operator: FormControl<AttributeOperator>;
  value: FormControl<string>;
  upper: FormControl<string>;
  optionIds: FormControl<string[]>;
  importance: FormControl<Importance>;
}>;

export function criterionRow(
  fb: NonNullableFormBuilder,
  definition: AttributeDefinition,
  saved?: PreferenceWrite['attributes'][number],
): CriterionRow {
  const allowed = operatorsFor(definition.data_type);
  const operator = saved && allowed.includes(saved.operator) ? saved.operator : allowed[0];
  const operand = saved?.value;
  const range =
    typeof operand === 'object' && operand !== null && 'min' in operand ? operand : null;
  const value = range ? range.min : operand;
  return fb.group({
    operator: fb.control<AttributeOperator>(operator),
    value: ['string', 'number', 'boolean'].includes(typeof value) ? String(value) : '',
    upper: range ? String(range.max) : '',
    optionIds: fb.control<string[]>(Array.isArray(value) ? value.map(String) : []),
    importance: fb.control<Importance>(saved?.importance ?? 'preferred'),
  });
}

export function criterionPayload(definition: AttributeDefinition, row: CriterionRow) {
  const raw = row.getRawValue();
  if (!operatorsFor(definition.data_type).includes(raw.operator))
    throw new Error('Unsupported operator');
  const value = attributeValue(definition, raw) as Operand | undefined;
  return value === undefined
    ? undefined
    : {
        attribute_id: definition.id,
        operator: raw.operator,
        value,
        importance: raw.importance,
      };
}

export function decimalRange(min: string, max: string, wholeDigits: number) {
  const pattern = new RegExp('^\\d{1,' + wholeDigits + '}(?:\\.\\d{1,2})?$');
  const scaled = (value: string) => {
    const [whole, fraction = ''] = value.split('.');
    return BigInt(whole + fraction.padEnd(2, '0'));
  };
  return (
    (!min || pattern.test(min)) &&
    (!max || pattern.test(max)) &&
    (!min || !max || scaled(min) <= scaled(max))
  );
}

export function preferencePatch(
  original: Preference,
  draft: PreferenceWrite,
): Partial<PreferenceWrite> {
  const keys = Object.keys(draft) as (keyof PreferenceWrite)[];
  return Object.fromEntries(
    keys
      .filter(
        (key) =>
          JSON.stringify(original[key]) !== JSON.stringify(draft[key]) ||
          (key === 'attributes' && original.property_type_id !== draft.property_type_id),
      )
      .map((key) => [key, draft[key]]),
  );
}

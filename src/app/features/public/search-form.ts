import {
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
} from '@angular/forms';
import { catchError, distinctUntilChanged, of, startWith, switchMap } from 'rxjs';
import { Locale } from '../../core/locale';
import { MarketApi } from './market-api';
import { AttributeDefinition, catalogName, Location } from './market.models';
import { canBrowseLocation } from './location-hierarchy';
import { readState } from './read-state';
import {
  AttributeOperator,
  Criterion,
  hasPriceContext,
  safeId,
  searchError,
  SearchState,
} from './search-state';

const operators = {
  eq: 'equals',
  gte: 'atLeast',
  lte: 'atMost',
  between: 'between',
  in: 'matches',
} as const;

@Component({
  selector: 'app-search-form',
  imports: [ReactiveFormsModule],
  templateUrl: './search-form.html',
  styleUrl: './search-form.css',
})
export class SearchForm {
  protected readonly locale = inject(Locale);
  private readonly api = inject(MarketApi);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly destroy = inject(DestroyRef);
  readonly state = input.required<SearchState>();
  readonly apply = output<SearchState>();
  protected readonly validation = signal<ReturnType<typeof searchError>>(null);
  protected readonly refsError = signal(false);
  protected readonly definitionsError = signal(false);
  protected readonly operators = operators;
  protected readonly name = catalogName;
  protected readonly types = toSignal(this.reference(this.api.propertyTypes), { initialValue: [] });
  protected readonly currencies = toSignal(this.reference(this.api.currencies), {
    initialValue: [],
  });
  protected readonly governorates = toSignal(this.reference(this.api.governorates), {
    initialValue: [],
  });
  protected readonly countries = signal<readonly import('./market.models').CatalogEntry[]>([]);
  protected readonly amenities = signal<readonly import('./market.models').Amenity[]>([]);
  protected readonly amenityKeyword = signal('');
  protected readonly matchingAmenities = computed(() => {
    const query = this.amenityKeyword().trim().toLowerCase();
    return this.amenities().filter((item) =>
      this.name(item, this.locale.current())?.toLowerCase().includes(query),
    );
  });
  protected readonly base = this.fb.group({
    purpose: this.fb.control<SearchState['purpose']>(''),
    keyword: '',
    property_type_id: '',
    country_id: '',
    governorate: '',
    location_ids: this.fb.control<string[]>([]),
    currency_id: '',
    min_price: '',
    max_price: '',
    rental_period: '',
    min_area: '',
    max_area: '',
    amenity_ids: this.fb.control<string[]>([]),
  });
  protected changeAmenity(id: string, event: Event) {
    this.toggleAmenity(id, (event.target as HTMLInputElement).checked);
  }

  protected toggleAmenity(id: string, checked: boolean) {
    const control = this.base.controls.amenity_ids;
    const values = control.value.filter((value) => value !== id);
    control.setValue(checked ? [...values, id] : values);
    control.markAsDirty();
  }

  protected clearAmenities() {
    this.base.controls.amenity_ids.setValue([]);
    this.base.controls.amenity_ids.markAsDirty();
  }

  private readonly selectedType = this.base.controls.property_type_id;
  private readonly country = toSignal(this.base.controls.country_id.valueChanges, {
    initialValue: '',
  });
  protected readonly governorate = toSignal(this.base.controls.governorate.valueChanges, {
    initialValue: '',
  });
  protected readonly availableGovernorates = computed(() =>
    this.governorates().filter(
      (item) => !this.country() || String(item.country_id) === this.country(),
    ),
  );
  protected readonly page = signal(1);
  protected readonly locationTrail = signal<readonly Location[]>([]);
  private readonly locationQuery = computed(() => ({
    country: this.country(),
    page: this.page(),
    parent: this.locationTrail().at(-1)?.id ?? this.governorate(),
  }));
  protected readonly locations = toSignal(
    toObservable(this.locationQuery).pipe(
      switchMap(({ country, page, parent }) =>
        readState(this.api.locationPage(page, country, parent)),
      ),
    ),
  );
  protected readonly attributes = this.fb.array<
    FormGroup<{
      operator: FormControl<AttributeOperator>;
      value: FormControl<string>;
      upper: FormControl<string>;
      optionIds: FormControl<string[]>;
    }>
  >([]);
  protected readonly definitions = signal<readonly AttributeDefinition[]>([]);
  protected readonly hierarchy = computed(() => {
    const page = this.locations();
    return page?.kind === 'ready' ? organizeLocations(page.value.data) : [];
  });
  protected readonly selectedOutsidePage = computed(() => {
    const available = new Set(this.hierarchy().map(({ location }) => location.id));
    return this.selectedLocations().filter((id) => !available.has(id));
  });
  private readonly selectedLocations = toSignal(this.base.controls.location_ids.valueChanges, {
    initialValue: [],
  });
  private initialCriteria: readonly Criterion[] = [];
  private restoredType = '';

  constructor() {
    effect(() => {
      const current = this.state();
      this.page.set(1);
      this.locationTrail.set([]);
      this.validation.set(null);
      this.initialCriteria = current.attributes;
      this.restoredType = current.property_type_id;
      this.base.patchValue(current);
      untracked(() => this.syncAttributes(this.definitions()));
    });
    this.selectedType.valueChanges
      .pipe(
        startWith(this.selectedType.value),
        distinctUntilChanged(),
        switchMap((type) => {
          this.attributes.clear();
          this.definitions.set([]);
          this.definitionsError.set(false);
          if (!safeId(type)) return of([]);
          return this.api.attributes(Number(type)).pipe(
            catchError(() => {
              this.definitionsError.set(true);
              return of([]);
            }),
          );
        }),
        takeUntilDestroyed(this.destroy),
      )
      .subscribe((definitions) => {
        this.definitions.set(definitions);
        this.syncAttributes(definitions);
      });
    effect(() => {
      this.reference(this.api.countries)
        .pipe(takeUntilDestroyed(this.destroy))
        .subscribe((data) => this.countries.set(data));
      this.reference(this.api.amenities)
        .pipe(takeUntilDestroyed(this.destroy))
        .subscribe((data) => this.amenities.set(data));
    });
  }

  protected operatorsFor(definition: AttributeDefinition): readonly AttributeOperator[] {
    switch (definition.data_type) {
      case 'multi_select':
        return ['in'];
      case 'single_select':
        return ['eq', 'in'];
      case 'boolean':
      case 'text':
        return ['eq'];
      default:
        return ['eq', 'gte', 'lte', 'between'];
    }
  }

  protected updateType() {
    this.initialCriteria = [];
    this.restoredType = '';
  }
  protected updatePurpose() {
    if (this.base.controls.purpose.value !== 'rent') this.base.controls.rental_period.setValue('');
  }
  protected updateCountry() {
    this.base.controls.governorate.setValue('');
    this.updateGovernorate();
  }
  protected updateGovernorate() {
    this.base.controls.location_ids.setValue([]);
    this.locationTrail.set([]);
    this.page.set(1);
  }

  protected readonly canBrowse = computed(() => {
    const ids = this.selectedLocations();
    return this.governorate() && ids.length === 1
      ? this.hierarchy().find(
          ({ location }) => location.id === ids[0] && canBrowseLocation(location),
        )?.location
      : undefined;
  });

  protected browseLocation(location?: Location) {
    this.locationTrail.update((trail) => (location ? [...trail, location] : trail.slice(0, -1)));
    this.base.controls.location_ids.setValue([]);
    this.page.set(1);
  }

  protected changeLocationPage(delta: number) {
    this.page.update((page) => Math.max(1, Math.min(10000, page + delta)));
  }

  protected submit() {
    const raw = this.base.getRawValue();
    const criteria: Criterion[] = [];
    try {
      this.attributes.getRawValue().forEach((row, i) => {
        const definition = this.definitions()[i];
        const value = attributeValue(definition, row);
        if (value !== undefined)
          criteria.push({ attribute_id: definition.id, operator: row.operator, value });
      });
      if (criteria.length > 12 || raw.amenity_ids.length > 20 || raw.location_ids.length > 12)
        throw new Error('Filter limit');
    } catch {
      this.validation.set('invalidAttributes');
      return;
    }
    const next: SearchState = {
      ...this.state(),
      ...raw,
      keyword: raw.keyword.trim(),
      rental_period: raw.rental_period.trim(),
      attributes:
        !this.definitions().length && raw.property_type_id === this.restoredType
          ? [...this.initialCriteria]
          : criteria,
      location_ids: raw.location_ids.length
        ? raw.location_ids
        : this.locationTrail()
            .slice(-1)
            .map((location) => location.id),
      page: 1,
    };
    if (next.sort.startsWith('price_') && !hasPriceContext(next)) next.sort = 'newest';
    const error = searchError(next);
    this.validation.set(error);
    if (!error) this.apply.emit(next);
  }

  private syncAttributes(definitions: readonly AttributeDefinition[]) {
    this.attributes.clear();
    const restored = this.selectedType.value === this.restoredType ? this.initialCriteria : [];
    for (const definition of definitions) {
      const found = restored.find(
        (row) =>
          row.attribute_id === definition.id &&
          this.operatorsFor(definition).includes(row.operator),
      );
      const range =
        found?.operator === 'between'
          ? (found.value as { min?: unknown; max?: unknown } | null)
          : null;
      const value = range ? range.min : found?.value;
      this.attributes.push(
        this.fb.group({
          operator: this.fb.control(found?.operator ?? this.operatorsFor(definition)[0]),
          value:
            typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
              ? String(value)
              : '',
          upper: range?.max == null ? '' : String(range.max),
          optionIds: this.fb.control(Array.isArray(value) ? value.map(String) : []),
        }),
      );
    }
  }

  private reference<T>(source: import('rxjs').Observable<readonly T[]>) {
    return source.pipe(
      catchError(() => {
        this.refsError.set(true);
        return of([]);
      }),
    );
  }
}

interface AttributeInput {
  operator: AttributeOperator;
  value: string;
  upper: string;
  optionIds: string[];
}
export function attributeValue(definition: AttributeDefinition, row: AttributeInput): unknown {
  if (row.operator === 'in') {
    if (!row.optionIds.length) return undefined;
    if (
      row.optionIds.length > 100 ||
      row.optionIds.some(
        (id) => !safeId(id) || !definition.options.some((option) => String(option.id) === id),
      )
    )
      throw new Error('Invalid option');
    return row.optionIds.map(Number);
  }
  if (row.value === '' && (row.operator !== 'between' || row.upper === '')) return undefined;
  const parse = (value: string): string | number | boolean => {
    if (definition.data_type === 'boolean') {
      if (!['true', 'false'].includes(value)) throw new Error('Invalid boolean');
      return value === 'true';
    }
    if (definition.data_type === 'single_select') {
      if (!safeId(value) || !definition.options.some((option) => String(option.id) === value))
        throw new Error('Invalid option');
      return Number(value);
    }
    if (definition.data_type === 'integer' || definition.data_type === 'decimal') {
      const pattern =
        definition.data_type === 'integer' ? /^-?\d{1,16}$/ : /^-?\d{1,12}(?:\.\d{1,3})?$/;
      if (
        !pattern.test(value) ||
        (definition.min_value != null && Number(value) < Number(definition.min_value)) ||
        (definition.max_value != null && Number(value) > Number(definition.max_value))
      )
        throw new Error('Invalid number');
      if (definition.data_type === 'integer' && !Number.isSafeInteger(Number(value)))
        throw new Error('Unsupported integer');
      return definition.data_type === 'integer' ? Number(value) : value;
    }
    if (
      definition.data_type === 'date' &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(value) ||
        value.startsWith('0000-') ||
        new Date(value).toJSON()?.slice(0, 10) !== value)
    )
      throw new Error('Invalid date');
    if (!value.trim() || value.includes('\0') || value.length > 4000)
      throw new Error('Invalid value');
    return value;
  };
  const lower = parse(row.value);
  if (row.operator !== 'between') return lower;
  const upper = parse(row.upper);
  const reversed =
    definition.data_type === 'date' ? String(lower) > String(upper) : Number(lower) > Number(upper);
  if (reversed) throw new Error('Invalid range');
  return { min: lower, max: upper };
}

function organizeLocations(locations: readonly Location[]) {
  const ids = new Set(locations.map((location) => location.id));
  const children = new Map<string | null, Location[]>();
  for (const location of locations) {
    const parent = location.parent_id && ids.has(location.parent_id) ? location.parent_id : null;
    const siblings = children.get(parent) ?? [];
    siblings.push(location);
    children.set(parent, siblings);
  }
  const output: { location: Location; depth: number }[] = [];
  const append = (parent: string | null, depth: number) => {
    if (depth > 4) return;
    for (const location of children.get(parent) ?? []) {
      output.push({ location, depth });
      append(location.id, depth + 1);
    }
  };
  append(null, 0);
  return output;
}

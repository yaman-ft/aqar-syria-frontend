import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { combineLatest, distinctUntilChanged, finalize, map, of, switchMap } from 'rxjs';
import { apiError } from '../../core/api/api-error';
import { Feedback } from '../../core/feedback/feedback.service';
import { Locale } from '../../core/locale';
import { LoadingIndicator } from '../../shared/loading-indicator';
import { RequestFeedback } from '../../shared/request-feedback';
import { MarketApi } from '../public/market-api';
import { Amenity, AttributeDefinition, catalogName, Location } from '../public/market.models';
import { canBrowseLocation } from '../public/location-hierarchy';
import { readState } from '../public/read-state';
import { safeId } from '../public/search-state';
import {
  criterionPayload,
  criterionRow,
  CriterionRow,
  decimalRange,
  importanceLabels,
  importanceValues,
  operatorLabels,
  operatorsFor,
  preferencePatch,
} from './preference-fields';
import { PreferenceSummary } from './preference-summary';
import { PreferencesStore } from './preferences-store';
import { Importance, Preference, PreferenceWrite, SeekerApi } from './seeker-api';

@Component({
  imports: [ReactiveFormsModule, RouterLink, LoadingIndicator, RequestFeedback, PreferenceSummary],
  templateUrl: './preference-form.html',
  styleUrl: './preference-form.css',
  host: {
    '(window:beforeunload)': 'beforeUnload($event)',
    '(window:aqar:before-language-reload)': 'beforeLanguageReload($event)',
  },
})
export class PreferenceForm {
  protected readonly locale = inject(Locale);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(SeekerApi);
  private readonly market = inject(MarketApi);
  private readonly store = inject(PreferencesStore);
  private readonly feedback = inject(Feedback);
  private readonly destroy = inject(DestroyRef);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly rawId = this.route.snapshot.paramMap.get('id');
  protected readonly id = this.rawId && safeId(this.rawId) ? Number(this.rawId) : null;
  protected readonly invalidId = this.rawId !== null && this.id === null;
  private readonly reload = signal(0);
  protected readonly original = toSignal(
    combineLatest([toObservable(this.store.account), toObservable(this.reload)]).pipe(
      switchMap(([account]) =>
        this.id && account ? readState(this.api.preference(this.id)) : of(null),
      ),
    ),
  );
  protected readonly step = signal(1);
  protected readonly steps = [
    'preferenceRequirements',
    'preferenceLocationBudget',
    'preferenceSpecifications',
    'reviewPreference',
  ] as const;
  protected readonly pending = signal(false);
  protected readonly error = signal<Parameters<Locale['t']>[0] | null>(null);
  protected readonly fieldErrors = signal<Readonly<Record<string, string>>>({});
  protected readonly issues = computed(() =>
    Object.entries(this.fieldErrors()).map(([key, message]) => {
      const index = /^attributes\.(\d+)/.exec(key)?.[1];
      const criterion = index === undefined ? undefined : this.preview()?.attributes[Number(index)];
      const label = criterion
        ? this.attributeName(criterion.attribute_id)
        : ({
            name: this.locale.t('preferenceName'),
            purpose: this.locale.t('purpose'),
            property_type_id: this.locale.t('type'),
            location_ids: this.locale.t('preferenceLocations'),
            currency_id: this.locale.t('currency'),
            min_price: this.locale.t('minPrice'),
            max_price: this.locale.t('maxPrice'),
            min_area: this.locale.t('minArea'),
            max_area: this.locale.t('maxArea'),
          }[key.split('.')[0]] ?? this.locale.t('invalid'));
      return { key, message, label };
    }),
  );
  protected readonly selection = signal<readonly string[]>([]);
  protected readonly visited = signal<readonly Location[]>([]);
  protected readonly trail = signal<readonly Location[]>([]);
  protected readonly locationPage = signal(1);
  protected readonly selectedType = signal('');
  protected readonly amenities = signal<Readonly<Record<number, Importance>>>({});
  protected readonly rows = signal<
    readonly { definition: AttributeDefinition; form: CriterionRow }[]
  >([]);
  protected readonly stale = signal(false);
  protected readonly preview = signal<PreferenceWrite | null>(null);
  protected readonly form = this.fb.group({
    name: '',
    purpose: 'sale' as PreferenceWrite['purpose'],
    type: '',
    currency: '',
    min_price: '',
    max_price: '',
    min_area: '',
    max_area: '',
    is_active: true,
  });
  protected readonly numericFields = ['min_price', 'max_price', 'min_area', 'max_area'] as const;
  protected readonly numericLabels = {
    min_price: 'minPrice',
    max_price: 'maxPrice',
    min_area: 'minArea',
    max_area: 'maxArea',
  } as const;
  protected readonly name = catalogName;
  protected readonly canBrowseLocation = canBrowseLocation;
  protected readonly operatorsFor = operatorsFor;
  protected readonly operatorLabels = operatorLabels;
  protected readonly importanceLabels = importanceLabels;
  protected readonly importanceValues = importanceValues;
  protected readonly types = toSignal(readState(this.market.propertyTypes), { requireSync: true });
  protected readonly currencies = toSignal(readState(this.market.currencies), {
    requireSync: true,
  });
  protected readonly features = toSignal(readState(this.market.amenities), { requireSync: true });
  private readonly rootLocations = toSignal(readState(this.market.governorates), {
    requireSync: true,
  });
  private readonly initialLocations = toSignal(readState(this.market.locations), {
    requireSync: true,
  });
  private readonly locationQuery = computed(() => ({
    parent: this.trail().at(-1)?.id,
    page: this.locationPage(),
  }));
  protected readonly children = toSignal(
    toObservable(this.locationQuery).pipe(
      switchMap(({ parent, page }) =>
        parent ? readState(this.market.locationPage(page, '', parent)) : of(null),
      ),
    ),
  );
  protected readonly locationOptions = computed(() => {
    const children = this.children();
    const roots = this.rootLocations();
    if (this.trail().length) return children?.kind === 'ready' ? children.value.data : [];
    return roots.kind === 'ready' ? roots.value : [];
  });
  protected readonly locationError = computed(
    () => this.rootLocations().kind === 'error' || this.children()?.kind === 'error',
  );
  protected readonly knownLocations = computed(() => {
    const roots = this.rootLocations();
    const initial = this.initialLocations();
    return [
      ...this.visited(),
      ...(roots.kind === 'ready' ? roots.value : []),
      ...(initial.kind === 'ready' ? initial.value : []),
    ];
  });
  protected readonly definitions = toSignal(
    combineLatest([
      toObservable(this.selectedType).pipe(distinctUntilChanged()),
      toObservable(this.reload),
    ]).pipe(
      switchMap(([type]) =>
        safeId(type)
          ? readState(this.market.attributes(Number(type))).pipe(map((state) => ({ type, state })))
          : of(null),
      ),
    ),
  );
  protected readonly catalogPending = computed(() => {
    const definitions = this.definitions();
    return (
      this.features().kind === 'loading' ||
      definitions?.type !== this.selectedType() ||
      definitions?.state.kind === 'loading'
    );
  });
  private carry: PreferenceWrite['attributes'] = [];
  private loaded: Preference | null = null;
  private edited = false;

  constructor() {
    effect(() => {
      const state = this.original();
      if (state?.kind === 'ready') untracked(() => this.restore(state.value));
    });
    effect(() => {
      const response = this.definitions();
      if (response?.state.kind !== 'ready' || response.type !== this.selectedType()) return;
      const definitions = response.state.value;
      untracked(() => {
        this.stale.set(
          this.carry.some((row) => !definitions.some((item) => item.id === row.attribute_id)),
        );
        this.rows.set(
          definitions.map((definition) => {
            const saved = this.carry.find((row) => row.attribute_id === definition.id);
            if (saved && !operatorsFor(definition.data_type).includes(saved.operator)) {
              this.stale.set(true);
              return { definition, form: criterionRow(this.fb, definition) };
            }
            return { definition, form: criterionRow(this.fb, definition, saved) };
          }),
        );
      });
    });
  }

  protected retry() {
    this.reload.update((value) => value + 1);
  }
  protected changeType(value: string) {
    this.carry = this.collectCriteria(false);
    if (this.carry.length && !window.confirm(this.locale.t('preferenceTypeChange'))) {
      this.form.controls.type.setValue(this.selectedType());
      return;
    }
    this.edited = true;
    this.rows.set([]);
    this.selectedType.set(value);
  }
  protected browse(location?: Location) {
    this.trail.update((trail) => (location ? [...trail, location] : trail.slice(0, -1)));
    this.locationPage.set(1);
  }
  protected toggleLocation(entry: Location) {
    if (entry.requires_client_confirmation !== false) return;
    this.edited = true;
    this.visited.update((items) =>
      items.some((item) => item.id === entry.id) ? items : [...items, entry],
    );
    this.selection.update((ids) =>
      ids.includes(entry.id) ? ids.filter((id) => id !== entry.id) : [...ids, entry.id],
    );
  }
  protected removeLocation(id: string) {
    this.edited = true;
    this.selection.update((ids) => ids.filter((value) => value !== id));
  }
  protected locationName(id: string) {
    return (
      catalogName(
        this.knownLocations().find((item) => item.id === id),
        this.locale.current(),
      ) ?? this.locale.t('unavailableCatalogValue')
    );
  }
  protected setAmenity(id: number, value: string) {
    this.edited = true;
    this.amenities.update((current) => {
      const next = { ...current };
      const importance = importanceValues.find((item) => item === value);
      if (importance) next[id] = importance;
      else delete next[id];
      return next;
    });
  }
  protected hasUnavailableAmenities(entries: readonly Amenity[]) {
    return Object.keys(this.amenities()).some(
      (id) => !entries.some((entry) => entry.id === Number(id)),
    );
  }
  protected attributeName(id: number) {
    return (
      catalogName(
        this.rows().find((row) => row.definition.id === id)?.definition,
        this.locale.current(),
      ) ?? this.locale.t('unavailableCatalogValue')
    );
  }
  protected amenityName(id: number) {
    const features = this.features();
    return features.kind === 'ready'
      ? catalogName(
          features.value.find((entry) => entry.id === id),
          this.locale.current(),
        )
      : '';
  }
  protected criterionValue(criterion: PreferenceWrite['attributes'][number]) {
    const value = criterion.value;
    const options = this.rows().find((row) => row.definition.id === criterion.attribute_id)
      ?.definition.options;
    const option = (id: number) =>
      catalogName(
        options?.find((item) => item.id === id),
        this.locale.current(),
      ) ?? String(id);
    if (typeof value === 'boolean') return this.locale.t(value ? 'selectYes' : 'selectNo');
    if (typeof value === 'object' && 'min' in value) return value.min + ' – ' + value.max;
    if (typeof value === 'object') return value.map(option).join(' · ');
    return typeof value === 'number' && options?.length ? option(value) : String(value);
  }
  protected clearUnavailable() {
    const features = this.features();
    if (features.kind !== 'ready') return;
    this.amenities.update((items) =>
      Object.fromEntries(
        Object.entries(items).filter(([id]) =>
          features.value.some((entry) => entry.id === Number(id)),
        ),
      ),
    );
    this.stale.set(false);
    this.edited = true;
  }
  protected next() {
    this.error.set(null);
    if (
      this.step() === 1 &&
      (!safeId(this.form.controls.type.value) ||
        this.form.controls.name.value.length > 150 ||
        this.form.controls.name.value.includes('\0'))
    ) {
      this.error.set('invalid');
      return;
    }
    if (this.step() === 2) {
      const raw = this.form.getRawValue();
      if (
        !this.selection().length ||
        this.selection().length > 128 ||
        this.knownLocations().some(
          (place) =>
            this.selection().includes(place.id) && place.requires_client_confirmation !== false,
        ) ||
        (!raw.currency && (raw.min_price || raw.max_price)) ||
        !decimalRange(raw.min_price, raw.max_price, 12) ||
        !decimalRange(raw.min_area, raw.max_area, 10)
      ) {
        this.error.set('invalid');
        return;
      }
    }
    if (this.step() === 3) {
      const payload = this.payload();
      if (!payload) return;
      this.preview.set(payload);
    }
    this.step.update((step) => step + 1);
  }

  protected save() {
    const account = this.store.account();
    if (this.pending() || account === null || this.step() !== 4) return;
    const payload = this.payload();
    if (!payload) return;
    this.fieldErrors.set({});
    this.error.set(null);
    this.pending.set(true);
    this.api
      .save(this.loaded ? preferencePatch(this.loaded, payload) : payload, this.id)
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.pending.set(false)),
      )
      .subscribe({
        next: ({ data }) => {
          if (this.store.account() !== account) return;
          this.store.reload();
          this.edited = false;
          this.form.markAsPristine();
          this.rows().forEach((row) => row.form.markAsPristine());
          this.feedback.show('preferenceSaved', 'success');
          void this.router.navigate(
            data.is_active ? ['/account/seeker/recommendations'] : ['/account/seeker/preferences'],
            data.is_active ? { queryParams: { preference: data.id } } : {},
          );
        },
        error: (error: unknown) => this.showError(error),
      });
  }

  mayLeave() {
    return (
      this.store.account() === null ||
      !this.dirty() ||
      window.confirm(this.locale.t('preferenceUnsaved'))
    );
  }
  protected beforeLanguageReload(event: Event) {
    if (!this.mayLeave()) event.preventDefault();
    else this.languageReloadConfirmed = true;
  }

  private languageReloadConfirmed = false;

  protected beforeUnload(event: BeforeUnloadEvent) {
    if (this.languageReloadConfirmed) return;
    if (this.store.account() !== null && this.dirty()) event.preventDefault();
  }
  private dirty() {
    return this.form.dirty || this.edited || this.rows().some(({ form }) => form.dirty);
  }
  private restore(preference: Preference) {
    this.loaded = preference;
    this.carry = preference.attributes;
    this.form.reset({
      name: preference.name,
      purpose: preference.purpose,
      type: String(preference.property_type_id),
      currency: preference.currency_id === null ? '' : String(preference.currency_id),
      min_price: preference.min_price ?? '',
      max_price: preference.max_price ?? '',
      min_area: preference.min_area ?? '',
      max_area: preference.max_area ?? '',
      is_active: preference.is_active,
    });
    this.selection.set(preference.location_ids);
    this.amenities.set(
      Object.fromEntries(preference.amenities.map((item) => [item.amenity_id, item.importance])),
    );
    this.selectedType.set(String(preference.property_type_id));
  }
  private collectCriteria(strict: boolean): PreferenceWrite['attributes'] {
    return this.rows().flatMap(({ definition, form }) => {
      try {
        const criterion = criterionPayload(definition, form);
        return criterion ? [criterion] : [];
      } catch {
        if (strict) throw new Error('Invalid criterion');
        return [];
      }
    });
  }
  private payload(): PreferenceWrite | null {
    if (
      this.definitions()?.state.kind !== 'ready' ||
      this.features().kind !== 'ready' ||
      this.stale()
    ) {
      this.error.set('matchEditStale');
      return null;
    }
    const raw = this.form.getRawValue();
    try {
      const attributes = this.collectCriteria(true);
      const features = this.features();
      const amenities = Object.entries(this.amenities()).map(([id, importance]) => ({
        amenity_id: Number(id),
        importance,
      }));
      if (
        features.kind !== 'ready' ||
        amenities.some((item) => !features.value.some((feature) => feature.id === item.amenity_id))
      ) {
        this.error.set('matchEditStale');
        return null;
      }
      if (attributes.length + amenities.length > 64) {
        this.error.set('preferenceMaxCriteria');
        return null;
      }
      return {
        ...(raw.name.trim() ? { name: raw.name.trim() } : {}),
        purpose: raw.purpose,
        property_type_id: Number(raw.type),
        location_ids: this.selection(),
        currency_id: raw.currency ? Number(raw.currency) : null,
        min_price: raw.min_price || null,
        max_price: raw.max_price || null,
        min_area: raw.min_area || null,
        max_area: raw.max_area || null,
        move_in_date: this.loaded?.move_in_date ?? null,
        notes: this.loaded?.notes ?? null,
        is_active: raw.is_active,
        attributes,
        amenities,
      };
    } catch {
      this.error.set('invalidAttributes');
      return null;
    }
  }
  private showError(error: unknown) {
    if (error instanceof HttpErrorResponse && error.status === 422) {
      const fields: Record<string, string> = {};
      for (const [key, messages] of Object.entries(error.error?.errors ?? {})) {
        if (Array.isArray(messages) && typeof messages[0] === 'string') fields[key] = messages[0];
      }
      this.fieldErrors.set(fields);
      const keys = Object.keys(fields);
      if (keys.some((key) => /^(attributes|amenities)/.test(key))) this.step.set(3);
      else if (keys.some((key) => /^(location|currency|min_|max_)/.test(key))) this.step.set(2);
      else if (keys.some((key) => /^(name|purpose|property_type)/.test(key))) this.step.set(1);
      this.error.set(fields['preferences'] ? 'preferenceLimit' : 'invalid');
      return;
    }
    this.error.set(apiError(error));
  }
}

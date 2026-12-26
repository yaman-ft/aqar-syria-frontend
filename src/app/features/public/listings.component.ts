import { Component, computed, effect, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, convertToParamMap, Router, RouterLink } from '@angular/router';
import {
  catchError,
  combineLatest,
  distinctUntilChanged,
  map,
  of,
  startWith,
  Subject,
  switchMap,
} from 'rxjs';
import { Locale } from '../../core/locale';
import { LoadingIndicator } from '../../shared/loading-indicator';
import { RequestFeedback } from '../../shared/request-feedback';
import { Seo } from '../../core/seo';
import { ListingCard } from './listing-card';
import { MarketApi } from './market-api';
import { catalogName } from './market.models';
import { readState } from './read-state';
import { SearchForm } from './search-form';
import {
  hasPriceContext,
  readSearch,
  searchError,
  searchQuery,
  SearchState,
  sortOptions,
} from './search-state';

const chipKeys = {
  purpose: 'purpose',
  keyword: 'keyword',
  property_type_id: 'type',
  country_id: 'country',
  governorate: 'governorate',
  location_ids: 'location',
  currency_id: 'currency',
  min_price: 'minPrice',
  max_price: 'maxPrice',
  min_area: 'minArea',
  max_area: 'maxArea',
  rental_period: 'period',
  amenity_ids: 'amenities',
  attributes: 'attributes',
} as const;

@Component({
  imports: [RouterLink, SearchForm, ListingCard, RequestFeedback, LoadingIndicator],
  templateUrl: './listings.component.html',
  styleUrl: './listings.component.css',
})
export class ListingsComponent {
  protected readonly locale = inject(Locale);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(MarketApi);
  private readonly seo = inject(Seo);
  protected readonly state = toSignal(this.route.queryParamMap.pipe(map(readSearch)), {
    requireSync: true,
  });
  protected readonly query = computed(() => searchQuery(this.state()));
  protected readonly mapQuery = computed(() => searchQuery({ ...this.state(), page: 1 }));
  protected readonly governorates = toSignal(this.api.governorates.pipe(catchError(() => of([]))), {
    initialValue: [],
  });
  protected readonly invalid = computed(() => searchError(this.state()));
  protected readonly sortOptions = sortOptions;
  protected readonly priceSortable = computed(() => hasPriceContext(this.state()));
  protected readonly chips = computed(() => {
    const current = this.state();
    const catalog = this.catalog();
    const language = this.locale.current();
    return (Object.keys(chipKeys) as (keyof typeof chipKeys)[]).flatMap((key) => {
      const value = current[key];
      if (!value || (Array.isArray(value) && !value.length)) return [];
      let label: string | number = Array.isArray(value) ? value.length : value;
      if (key === 'purpose') label = this.locale.t(current.purpose === 'rent' ? 'rent' : 'sale');
      if (key === 'governorate')
        label =
          catalogName(
            this.governorates().find((item) => item.id === value),
            language,
          ) ?? label;
      if (key === 'property_type_id' && catalog.kind === 'ready')
        label =
          catalogName(
            catalog.value.types.find((type) => String(type.id) === value),
            language,
          ) ?? label;
      if (key === 'currency_id' && catalog.kind === 'ready')
        label =
          catalog.value.currencies.find((currency) => String(currency.id) === value)?.code ?? label;
      if (key === 'location_ids' && catalog.kind === 'ready')
        label =
          current.location_ids
            .map((id) =>
              catalogName(
                catalog.value.locations.find((location) => location.id === id),
                language,
              ),
            )
            .filter(Boolean)
            .join('، ') || label;
      return [{ key, text: this.locale.t(chipKeys[key]), label }];
    });
  });
  protected readonly catalog = toSignal(readState(this.api.displayCatalog), { requireSync: true });
  protected readonly mobile = signal(false);
  protected readonly listView = signal(false);
  protected readonly refresh = new Subject<void>();
  protected readonly result = toSignal(
    combineLatest([
      toObservable(this.state).pipe(
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
      ),
      this.refresh.pipe(startWith(undefined)),
    ]).pipe(
      switchMap(([state]) =>
        searchError(state) ? of(null) : readState(this.api.listings(searchQuery(state, 'list'))),
      ),
    ),
    { initialValue: null },
  );

  constructor() {
    effect(() =>
      this.seo.set({
        title: this.locale.t('listings'),
        description: this.locale.t('offers'),
        path: '/listings',
        index: Object.keys(this.query()).length === 0 && this.result()?.kind === 'ready',
      }),
    );
  }
  protected update(state: SearchState, dialog?: HTMLDialogElement) {
    dialog?.close();
    void this.router.navigate(['/listings'], { queryParams: searchQuery(state) });
  }
  protected sort(value: string) {
    const sort = sortOptions.find((item) => item === value);
    if (sort && (!sort.startsWith('price_') || this.priceSortable()))
      this.update({ ...this.state(), sort, page: 1 });
  }
  protected remove(key: keyof typeof chipKeys) {
    const query = searchQuery(this.state());
    const parameter = key === 'location_ids' || key === 'amenity_ids' ? key + '[]' : key;
    delete query[parameter];
    if (key === 'governorate') delete query['location_ids[]'];
    delete query['page'];
    if (key === 'property_type_id') delete query['attributes'];
    if (key === 'purpose') delete query['rental_period'];
    const next = readSearch(convertToParamMap(query));
    if (!hasPriceContext(next)) {
      next.min_price = '';
      next.max_price = '';
      if (next.sort.startsWith('price_')) next.sort = 'newest';
    }
    this.update(next);
  }
  protected open(dialog: HTMLDialogElement) {
    this.mobile.set(true);
    dialog.showModal();
  }
  protected navigatePage(delta: number) {
    const page = this.state().page + delta;
    if (page >= 1 && page <= 10000) this.update({ ...this.state(), page });
  }
}

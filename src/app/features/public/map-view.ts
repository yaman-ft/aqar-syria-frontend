import { Component, computed, effect, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  combineLatest,
  distinctUntilChanged,
  map,
  of,
  startWith,
  Subject,
  switchMap,
  timer,
} from 'rxjs';
import { Locale } from '../../core/locale';
import { LoadingIndicator } from '../../shared/loading-indicator';
import { Seo } from '../../core/seo';
import { RequestFeedback } from '../../shared/request-feedback';
import { ListingCard } from './listing-card';
import { MapCanvas } from './map/map-canvas';
import { MarketApi } from './market-api';
import { Bounds, formatDecimal, MapMarker } from './market.models';
import { readState } from './read-state';
import { SearchForm } from './search-form';
import { readSearch, searchError, searchQuery, SearchState } from './search-state';

function sameBounds(a: Bounds | null, b: Bounds | null): boolean {
  if (!a || !b) return a === b;
  return (
    Math.abs(a.north - b.north) < 0.00001 &&
    Math.abs(a.south - b.south) < 0.00001 &&
    Math.abs(a.east - b.east) < 0.00001 &&
    Math.abs(a.west - b.west) < 0.00001
  );
}

@Component({
  imports: [RouterLink, SearchForm, ListingCard, MapCanvas, RequestFeedback, LoadingIndicator],
  templateUrl: './map-view.html',
  styleUrl: './map-view.css',
})
export class MapView {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(MarketApi);
  private readonly seo = inject(Seo);
  protected readonly locale = inject(Locale);
  protected readonly retry = new Subject<void>();
  protected readonly selection = signal<number | null>(null);
  protected readonly group = signal<readonly number[]>([]);
  protected readonly failed = signal(false);
  protected readonly automatic = signal(true);
  protected readonly listMode = signal(false);
  private readonly camera = signal<Bounds | null>(null);
  private readonly area = signal<Bounds | null>(null);
  protected readonly moved = computed(() => !sameBounds(this.camera(), this.area()));
  protected readonly state = toSignal(this.route.queryParamMap.pipe(map(readSearch)), {
    requireSync: true,
  });
  protected readonly query = computed(() => searchQuery({ ...this.state(), page: 1 }));
  private readonly apiQuery = computed(() => ({
    filters: searchQuery(this.state(), 'map'),
    region: this.state().governorate,
  }));
  protected readonly invalid = computed(() => searchError(this.state()));
  protected readonly catalog = toSignal(readState(this.api.displayCatalog), { requireSync: true });
  protected readonly currencies = toSignal(readState(this.api.currencies), { requireSync: true });
  protected readonly result = toSignal(
    combineLatest([
      toObservable(this.area).pipe(distinctUntilChanged(sameBounds)),
      toObservable(this.apiQuery).pipe(
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
      ),
      this.retry.pipe(startWith(undefined)),
    ]).pipe(
      switchMap(([bounds, query]) =>
        bounds && !this.invalid()
          ? readState(
              timer(180).pipe(
                switchMap(() => this.api.markers(query.filters, bounds)),
                map((page) => ({ ...page, region: query.region })),
              ),
            )
          : of(null),
      ),
    ),
    { initialValue: null },
  );
  protected readonly markers = computed(() => {
    const result = this.result();
    return result?.kind === 'ready' ? result.value.data : [];
  });
  protected readonly focusRegion = computed(() => {
    const region = this.state().governorate;
    if (!region) return '';
    const result = this.result();
    return result?.kind === 'ready' && result.value.region === region ? region : null;
  });
  protected readonly pins = computed(() =>
    this.markers().map((marker) => ({
      id: marker.id,
      latitude: marker.public_latitude,
      longitude: marker.public_longitude,
      label: this.markerPrice(marker, true),
    })),
  );
  protected readonly visibleMarkers = computed(() => {
    const ids = this.group();
    return ids.length ? this.markers().filter((marker) => ids.includes(marker.id)) : this.markers();
  });
  protected readonly selected = computed(() =>
    this.markers().find((marker) => marker.id === this.selection()),
  );
  protected readonly preview = toSignal(
    toObservable(this.selected).pipe(
      switchMap((marker) => (marker ? readState(this.api.details(marker.slug)) : of(null))),
    ),
    { initialValue: null },
  );

  constructor() {
    effect(() =>
      this.seo.set({
        title: this.locale.t('map'),
        description: this.locale.t('approxText'),
        path: '/map',
      }),
    );
    effect(() => {
      const result = this.result();
      if (result?.kind === 'ready') {
        const ids = new Set(result.value.data.map((marker) => marker.id));
        const active = this.selection();
        if (active !== null && !ids.has(active)) this.selection.set(null);
        const group = this.group();
        if (group.some((id) => !ids.has(id))) this.group.set([]);
      }
    });
  }

  protected viewport(bounds: Bounds) {
    this.camera.set(bounds);
    if (!this.area() || this.automatic()) this.searchArea();
  }

  protected searchArea() {
    const bounds = this.camera();
    if (
      bounds &&
      bounds.north > bounds.south &&
      bounds.east > bounds.west &&
      !sameBounds(bounds, this.area())
    ) {
      this.area.set(bounds);
      this.group.set([]);
    }
  }

  protected toggleAutomatic(enabled: boolean) {
    this.automatic.set(enabled);
    if (enabled) this.searchArea();
  }

  protected select(id: number) {
    if (this.group().length && !this.group().includes(id)) this.group.set([]);
    this.selection.set(id);
  }

  protected showGroup(ids: number[]) {
    this.group.set(ids);
    this.selection.set(null);
  }

  protected update(state: SearchState) {
    this.group.set([]);
    void this.router.navigate(['/map'], { queryParams: searchQuery({ ...state, page: 1 }) });
  }

  protected markerPrice(marker: MapMarker, compact = false) {
    const currencies = this.currencies();
    const code =
      currencies.kind === 'ready'
        ? currencies.value.find((item) => item.id === marker.currency_id)?.code
        : '';
    const language = this.locale.current();
    const whole = marker.price.split('.')[0];
    const amount =
      compact && /^\d{7,}$/.test(whole)
        ? new Intl.NumberFormat(language, { notation: 'compact', maximumFractionDigits: 2 }).format(
            BigInt(whole),
          )
        : formatDecimal(marker.price, language);
    const price = [amount, code].filter(Boolean).join(' ');
    return marker.rental_period ? price + ' / ' + marker.rental_period : price;
  }
}

import { HttpErrorResponse } from '@angular/common/http';
import { DOCUMENT } from '@angular/common';
import { afterNextRender, Component, computed, DestroyRef, effect, inject } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  catchError,
  combineLatest,
  distinctUntilChanged,
  EMPTY,
  expand,
  filter,
  map,
  of,
  startWith,
  Subject,
  switchMap,
  timer,
} from 'rxjs';
import { apiError } from '../../core/api/api-error';
import { Locale } from '../../core/locale';
import { LoadingIndicator } from '../../shared/loading-indicator';
import { RequestFeedback } from '../../shared/request-feedback';
import { Seo } from '../../core/seo';
import { ListingCard } from './listing-card';
import { ListingGallery } from './listing-gallery';
import { MapCanvas } from './map/map-canvas';
import { ContactAction } from '../account/contact-action';
import { ReportAction } from '../account/report-action';
import { FavoriteAction } from '../account/favorite-action';
import { MarketApi } from './market-api';
import {
  catalogName,
  formatDecimal,
  mediaPath,
  publicCoordinate,
  PublicListing,
  slugPattern,
} from './market.models';
import { readState } from './read-state';
import { readSearch, searchQuery } from './search-state';

type Detail =
  | { kind: 'loading' }
  | { kind: 'missing' }
  | { kind: 'error'; error: ReturnType<typeof apiError> }
  | { kind: 'ready'; value: PublicListing };

@Component({
  imports: [
    RouterLink,
    ListingCard,
    ListingGallery,
    RequestFeedback,
    LoadingIndicator,
    FavoriteAction,
    ContactAction,
    ReportAction,
    MapCanvas,
  ],
  templateUrl: './listing-details.html',
  styleUrl: './listing-details.css',
})
export class ListingDetails {
  protected readonly locale = inject(Locale);
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(MarketApi);
  private readonly seo = inject(Seo);
  protected readonly refresh = new Subject<'retry' | 'revalidate'>();
  private readonly document = inject(DOCUMENT);
  protected readonly catalog = toSignal(readState(this.api.displayCatalog), { requireSync: true });
  protected readonly slug = toSignal(
    this.route.paramMap.pipe(
      map((params) => params.get('slug') ?? ''),
      distinctUntilChanged(),
    ),
    { requireSync: true },
  );
  protected readonly query = toSignal(
    this.route.queryParamMap.pipe(map((params) => searchQuery(readSearch(params)))),
    { requireSync: true },
  );
  protected readonly detail = toSignal(
    combineLatest([toObservable(this.slug), this.refresh.pipe(startWith(undefined))]).pipe(
      switchMap(([slug, action]) => {
        if (!slugPattern.test(slug)) return of({ kind: 'missing' } as const);
        return this.api.details(slug).pipe(
          switchMap((listing) => {
            const expires = listing.expires_at ? Date.parse(listing.expires_at) : NaN;
            if (expires <= Date.now()) return of({ kind: 'missing' } as const);
            const check = () =>
              timer(Math.min(Math.max(0, expires - Date.now()), 2_147_000_000)).pipe(
                map(() => Date.now() >= expires),
              );
            const expiration = Number.isFinite(expires)
              ? check().pipe(
                  expand((expired) => (expired ? EMPTY : check())),
                  filter(Boolean),
                )
              : EMPTY;
            return expiration.pipe(
              map((): Detail => ({ kind: 'missing' })),
              startWith({ kind: 'ready', value: listing } as Detail),
            );
          }),
          catchError((error: unknown) =>
            of(
              error instanceof HttpErrorResponse && [404, 410].includes(error.status)
                ? ({ kind: 'missing' } as const)
                : ({ kind: 'error', error: apiError(error) } as const),
            ),
          ),
          (response) =>
            action === 'revalidate'
              ? response
              : response.pipe(startWith({ kind: 'loading' } as const)),
        );
      }),
    ),
    { initialValue: { kind: 'loading' } as Detail },
  );
  protected readonly listing = computed(() => {
    const detail = this.detail();
    return detail.kind === 'ready' && detail.value.slug === this.slug() ? detail.value : null;
  });
  protected readonly approximateCenter = computed(() => {
    const listing = this.listing();
    const latitude = publicCoordinate(listing?.public_latitude, 90);
    const longitude = publicCoordinate(listing?.public_longitude, 180);
    return Number.isFinite(latitude) && Number.isFinite(longitude)
      ? ([latitude, longitude] as const)
      : null;
  });
  protected readonly detailPins = computed(() => {
    const center = this.approximateCenter();
    const listing = this.listing();
    return center && listing
      ? [
          {
            id: listing.id,
            latitude: center[0],
            longitude: center[1],
            label: this.locale.t('approx'),
          },
        ]
      : [];
  });
  protected readonly place = computed(() => {
    const catalog = this.catalog();
    return catalog.kind === 'ready'
      ? catalogName(
          catalog.value.locations.find((location) => location.id === this.listing()?.location_id),
          this.locale.current(),
        )
      : undefined;
  });
  protected readonly type = computed(() => {
    const catalog = this.catalog();
    return catalog.kind === 'ready'
      ? catalogName(
          catalog.value.types.find((type) => type.id === this.listing()?.property_type_id),
          this.locale.current(),
        )
      : undefined;
  });
  protected readonly currency = computed(() => {
    const catalog = this.catalog();
    return catalog.kind === 'ready'
      ? catalog.value.currencies.find((item) => item.id === this.listing()?.currency_id)
      : undefined;
  });
  protected readonly related = toSignal(
    toObservable(this.listing).pipe(
      switchMap((listing) =>
        listing?.property_type_id
          ? this.api
              .listings({
                property_type_id: String(listing.property_type_id),
                purpose: listing.purpose,
                per_page: '4',
              })
              .pipe(
                map((page) => page.data.filter((item) => item.id !== listing.id).slice(0, 3)),
                catchError(() => of([])),
              )
          : of([]),
      ),
    ),
    { initialValue: [] },
  );
  protected readonly format = formatDecimal;
  protected readonly published = computed(() => {
    const listing = this.listing();
    const timestamp = listing && Date.parse(listing.published_at);
    return typeof timestamp === 'number' && Number.isFinite(timestamp)
      ? new Intl.DateTimeFormat(this.locale.current(), {
          dateStyle: 'medium',
          timeZone: 'Asia/Damascus',
        }).format(timestamp)
      : null;
  });

  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      timer(60_000, 60_000)
        .pipe(takeUntilDestroyed(destroy))
        .subscribe(() => this.revalidate());
    });
    effect(() => {
      const listing = this.listing();
      const path = slugPattern.test(this.slug()) ? `/listings/${this.slug()}` : '/listings';
      if (!listing) {
        this.seo.set({
          title: this.locale.t('details'),
          description: this.locale.t('offers'),
          path,
        });
        return;
      }
      const image =
        listing.media?.find(
          (media) => media.is_cover && mediaPath(listing.slug, media, 'display'),
        ) ?? listing.media?.find((media) => mediaPath(listing.slug, media, 'display'));
      const imageUrl = (image && mediaPath(listing.slug, image, 'display')) || undefined;
      const currency = this.currency();
      this.seo.set({
        title: listing.title,
        description: [listing.title, this.place(), this.type()].filter(Boolean).join(' · '),
        path,
        index: true,
        image: imageUrl,
        structuredData: {
          '@type': 'RealEstateListing',
          name: listing.title,
          datePosted: listing.published_at,
          ...(currency
            ? { offers: { '@type': 'Offer', price: listing.price, priceCurrency: currency.code } }
            : {}),
        },
      });
    });
  }

  protected revalidate() {
    const listing = this.listing();
    if (!listing || this.document.visibilityState !== 'visible') return;
    if (listing.expires_at && Date.parse(listing.expires_at) - Date.now() <= 20_000) return;
    this.refresh.next('revalidate');
  }
}

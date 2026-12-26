import { Component, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { startWith, Subject, switchMap } from 'rxjs';
import { Locale } from '../../core/locale';
import { LoadingIndicator } from '../../shared/loading-indicator';
import { RequestFeedback } from '../../shared/request-feedback';
import { Seo } from '../../core/seo';
import { ListingCard } from './listing-card';
import { MarketApi } from './market-api';
import { catalogName } from './market.models';
import { readState } from './read-state';
import { searchQuery, SearchState } from './search-state';
import { HeroSearch } from './hero-search';
import { GovernorateCarouselComponent } from './governorate-carousel';
import { PlatformFeatures } from './platform-features';

@Component({
  imports: [
    RouterLink,
    HeroSearch,
    GovernorateCarouselComponent,
    PlatformFeatures,
    ListingCard,
    RequestFeedback,
    LoadingIndicator,
  ],
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
})
export class HomeComponent {
  protected readonly locale = inject(Locale);
  private readonly router = inject(Router);
  private readonly api = inject(MarketApi);
  private readonly seo = inject(Seo);
  protected readonly name = catalogName;
  protected readonly refresh = new Subject<void>();
  protected readonly types = toSignal(readState(this.api.propertyTypes), { requireSync: true });
  protected readonly locations = toSignal(readState(this.api.locations), { requireSync: true });
  protected readonly currencies = toSignal(readState(this.api.currencies), { requireSync: true });
  protected readonly latest = toSignal(
    this.refresh.pipe(
      startWith(undefined),
      switchMap(() => readState(this.api.listings({ per_page: '4' }))),
    ),
    { requireSync: true },
  );

  constructor() {
    effect(() =>
      this.seo.set({
        title: this.locale.t('marketTitle'),
        description: this.locale.t('homeText'),
        path: '/',
        index: true,
        image: '/market-architecture-1600.jpg',
        structuredData: {
          '@type': 'WebSite',
          name: 'AqarSyriaNL',
          inLanguage: this.locale.current(),
        },
      }),
    );
  }
  protected search(state: SearchState) {
    void this.router.navigate(['/listings'], { queryParams: searchQuery(state) });
  }
}

import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, distinctUntilChanged, map, of, switchMap } from 'rxjs';
import { Locale } from '../../core/locale';
import { LoadingIndicator } from '../../shared/loading-indicator';
import { RequestFeedback } from '../../shared/request-feedback';
import { ListingCard } from '../public/listing-card';
import { MarketApi } from '../public/market-api';
import { catalogName } from '../public/market.models';
import { readState } from '../public/read-state';
import { MatchExplanation } from './match-explanation';
import { PreferencesStore } from './preferences-store';
import { SeekerApi } from './seeker-api';

@Component({
  selector: 'app-seeker-recommendations',
  imports: [RouterLink, LoadingIndicator, RequestFeedback, ListingCard, MatchExplanation],
  template: `
    @if (compact()) {
      <header class="section-heading mb-3">
        <h2 class="text-xl">{{ locale.t('recommendations') }}</h2>
        <a class="text-link" routerLink="/account/seeker/recommendations">{{
          locale.t('viewAll')
        }}</a>
      </header>
    } @else {
      <h1 class="text-3xl mb-5">{{ locale.t('recommendations') }}</h1>
    }
    @let preferences = store.state();
    @if (preferences?.kind === 'error') {
      <app-request-feedback
        [message]="preferences.error"
        [canRetry]="true"
        (retry)="store.reload()"
      />
    } @else if (preferences?.kind !== 'ready') {
      <app-loading-indicator />
    } @else if (!store.profiles().length) {
      <div class="card grid gap-2">
        <p>{{ locale.t('noPreferences') }}</p>
        <a class="text-link" routerLink="/account/seeker/preferences/new">{{
          locale.t('preferenceCreate')
        }}</a>
      </div>
    } @else if (!store.active().length) {
      <div class="card grid gap-2">
        <p>{{ locale.t('noActivePreference') }}</p>
        <a class="text-link" routerLink="/account/seeker/preferences">{{
          locale.t('propertyPreferences')
        }}</a>
      </div>
    } @else {
      @if (!compact()) {
        <div class="card grid gap-3 mb-4">
          <label class="field"
            >{{ locale.t('currentPreference') }}
            <select #active (change)="choose(active.value)">
              <option value="" [selected]="!profile()">
                {{ locale.t('noDefaultPreference') }}
              </option>
              @for (entry of store.active(); track entry.id) {
                <option [value]="entry.id" [selected]="entry.id === profile()?.id">
                  {{ entry.name }}
                </option>
              }
            </select>
          </label>
          @if (requiresPeriod()) {
            <form (submit)="$event.preventDefault(); applyPeriod(period.value)" class="grid gap-2">
              <label class="field"
                >{{ locale.t('period') }}
                <input
                  #period
                  [value]="rentalPeriod()"
                  maxlength="50"
                  required
                  [placeholder]="locale.t('rentalRecommendationPeriod')"
                />
              </label>
              <button type="submit" class="button justify-self-start">
                {{ locale.t('search') }}
              </button>
            </form>
          }
        </div>
      }
      @if (!profile()) {
        <p role="status" class="card">
          {{ locale.t(selected() ? 'resourceMissing' : 'noDefaultPreference') }}
        </p>
      } @else if (requiresPeriod() && !rentalPeriod()) {
        <p class="card">{{ locale.t('rentalRecommendationPeriod') }}</p>
      } @else {
        @let response = result();
        @let labels = catalog();
        @if (response?.kind === 'error') {
          @if (response.error === 'invalid' || response.error === 'resourceMissing') {
            <div class="card grid gap-2">
              <p role="alert">
                {{ locale.t(response.error === 'invalid' ? 'matchEditStale' : 'resourceMissing') }}
              </p>
              <a
                class="text-link"
                [routerLink]="['/account/seeker/preferences', profile()?.id, 'edit']"
                >{{ locale.t('preferenceEdit') }}</a
              >
            </div>
          } @else {
            <app-request-feedback [message]="response.error" [canRetry]="true" (retry)="retry()" />
          }
        } @else if (response?.kind === 'ready') {
          @if (response.value.data.length) {
            <div class="listing-grid">
              @for (listing of response.value.data; track listing.id) {
                <div class="grid content-start gap-2 min-w-0">
                  <app-listing-card
                    [listing]="listing"
                    [matchScore]="listing.match_score"
                    [types]="labels?.types ?? []"
                    [locations]="labels?.locations ?? []"
                    [currencies]="labels?.currencies ?? []"
                  />
                  <app-match-explanation [listing]="listing" [labels]="explanations()" />
                </div>
              }
            </div>
          } @else {
            <div class="card grid gap-2">
              <p>{{ locale.t('matchNoResults') }}</p>
              <a
                class="text-link"
                [routerLink]="['/account/seeker/preferences', profile()?.id, 'edit']"
                >{{ locale.t('preferenceEdit') }}</a
              >
            </div>
          }
          @if (!compact() && (page() > 1 || response.value.links.next)) {
            <div class="flex flex-wrap gap-2 mt-4">
              <button
                type="button"
                class="button secondary"
                [disabled]="page() <= 1"
                (click)="page.set(page() - 1)"
              >
                {{ locale.t('prev') }}
              </button>
              <button
                type="button"
                class="button secondary"
                [disabled]="!response.value.links.next || page() >= 10000"
                (click)="page.set(page() + 1)"
              >
                {{ locale.t('next') }}
              </button>
            </div>
          }
        } @else {
          <app-loading-indicator />
        }
      }
    }
  `,
})
export class Recommendations {
  readonly compact = input(false);
  protected readonly locale = inject(Locale);
  protected readonly store = inject(PreferencesStore);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(SeekerApi);
  private readonly market = inject(MarketApi);
  private lastProfile: number | undefined;
  private readonly params = toSignal(this.route.queryParamMap);
  protected readonly selected = computed(() =>
    this.compact() ? null : this.params()?.get('preference'),
  );
  protected readonly page = signal(1);
  protected readonly rentalPeriod = signal('');
  private readonly revision = signal(0);
  protected readonly profile = computed(() => {
    const selected = this.selected();
    return selected
      ? this.store.active().find((entry) => String(entry.id) === selected)
      : this.store.defaultProfile();
  });
  protected readonly requiresPeriod = computed(() => {
    const profile = this.profile();
    return (
      profile?.purpose === 'rent' && (profile.min_price !== null || profile.max_price !== null)
    );
  });
  private readonly query = computed(() => {
    const profile = this.profile();
    const account = this.store.account();
    const period = this.requiresPeriod() ? this.rentalPeriod() : '';
    return profile && account && (!this.requiresPeriod() || period)
      ? {
          account,
          id: profile.id,
          page: this.page(),
          period,
          revision: this.revision(),
          perPage: this.compact() ? 3 : 12,
        }
      : null;
  });
  private readonly response = toSignal(
    toObservable(this.query).pipe(
      distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
      switchMap((query) =>
        query
          ? readState(
              this.api.recommendations(query.id, query.period, query.page, query.perPage),
            ).pipe(map((state) => ({ query, state })))
          : of(null),
      ),
    ),
  );
  protected readonly result = computed(() => {
    const response = this.response();
    return response && JSON.stringify(response.query) === JSON.stringify(this.query())
      ? response.state
      : null;
  });
  protected readonly catalog = toSignal(
    this.market.displayCatalog.pipe(catchError(() => of(null))),
  );
  private readonly features = toSignal(this.market.amenities.pipe(catchError(() => of([]))), {
    initialValue: [],
  });
  private readonly definitions = toSignal(
    toObservable(computed(() => this.profile()?.property_type_id)).pipe(
      distinctUntilChanged(),
      switchMap((type) =>
        type ? this.market.attributes(type).pipe(catchError(() => of([]))) : of([]),
      ),
    ),
    { initialValue: [] },
  );
  protected readonly explanations = computed(() => {
    const language = this.locale.current();
    return Object.fromEntries([
      ...this.features().map((entry) => [
        'amenity.' + entry.id,
        catalogName(entry, language) ?? '',
      ]),
      ...this.definitions().map((entry) => [
        'attribute.' + entry.id,
        catalogName(entry, language) ?? '',
      ]),
    ]);
  });

  constructor() {
    effect(() => {
      const id = this.profile()?.id;
      if (id === this.lastProfile) return;
      this.lastProfile = id;
      this.page.set(1);
      this.rentalPeriod.set('');
    });
  }
  protected choose(value: string) {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { preference: value || null },
    });
  }
  protected applyPeriod(value: string) {
    const period = value.trim();
    if (!period || period.length > 50 || period.includes('\0')) return;
    this.page.set(1);
    this.rentalPeriod.set(period);
  }
  protected retry() {
    this.revision.update((value) => value + 1);
  }
}

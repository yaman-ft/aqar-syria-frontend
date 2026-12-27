import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ListingCard } from '../public/listing-card';
import { MarketApi } from '../public/market-api';
import { readState } from '../public/read-state';
import { Notifications } from '../account/notifications';
import { Router, RouterLink } from '@angular/router';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { AuthService } from '../../core/auth/auth.service';
import { Locale } from '../../core/locale';
import { GovernorateCarouselComponent } from '../public/governorate-carousel';
import { HeroSearch } from '../public/hero-search';
import { SearchState, searchQuery } from '../public/search-state';
import { Recommendations } from '../seeker/recommendations';
import { PreferenceSummary } from '../seeker/preference-summary';
import { PreferencesStore } from '../seeker/preferences-store';
import { NotificationCount } from '../account/notification-count';

@Component({
  imports: [
    RouterLink,
    HeroSearch,
    GovernorateCarouselComponent,
    Recommendations,
    PreferenceSummary,
    Notifications,
    ListingCard,
  ],
  template: `
    <section class="market-container py-8">
      <div class="card mb-5 bg-[var(--mist)]">
        <h1 class="text-3xl mb-3">
          {{ locale.t('seekerWelcome') }} <bdi>{{ name() }}</bdi>
        </h1>
        <nav class="flex flex-wrap gap-2" [attr.aria-label]="locale.t('accountMenu')">
          <a class="button secondary" routerLink="/account/notifications"
            >{{ locale.t('notifications') }}
            @if (notifications.unread(); as count) {
              <bdi>{{ count }}</bdi>
            }
          </a>
          @if (permissions.has('owner_workspace')) {
            <a class="button secondary" routerLink="/account/owner/properties/new">{{
              locale.t('ownerAddProperty')
            }}</a>
            <a class="button secondary" routerLink="/account/owner">{{
              locale.t('ownerWorkspace')
            }}</a>
          }
          @if (permissions.has('organization_workspace')) {
            <a class="button secondary" routerLink="/account/organization">
              {{ locale.t('organizationWorkspace') }}
              @if (organization(); as current) {
                <bdi>{{ locale.current() === 'ar' ? current.name_ar : current.name_en }}</bdi>
              }
            </a>
          }
          @if (permissions.has('seeker_workspace')) {
            <a class="button secondary" routerLink="/account/seeker">{{
              locale.t('seekerWorkspace')
            }}</a>
            <a class="button secondary" routerLink="/account/seeker/preferences">{{
              locale.t('propertyPreferences')
            }}</a>
          }
          @if (permissions.has('listing_favorites')) {
            <a class="button secondary" routerLink="/account/favorites">{{
              locale.t('favorites')
            }}</a>
          }
          @if (permissions.has('contact_requests')) {
            <a class="button secondary" routerLink="/account/contact-requests">{{
              locale.t('contactRequests')
            }}</a>
          }
        </nav>
      </div>
      <app-hero-search (apply)="search($event)" />
      @if (permissions.has('seeker_workspace')) {
        <section class="mt-6">
          @if (store.defaultProfile(); as preference) {
            <div class="card mb-4">
              <h2 class="text-xl">
                {{ locale.t('currentPreference') }} · <bdi>{{ preference.name }}</bdi>
              </h2>
              <app-preference-summary [preference]="preference" />
            </div>
          }
          <app-seeker-recommendations [compact]="true" />
        </section>
      }
      @if (latest(); as properties) {
        @if (properties.kind === 'ready' && !permissions.has('seeker_workspace')) {
          @let labels = catalog();
          <section class="mt-6">
            <h2 class="text-xl mb-3">{{ locale.t('listings') }}</h2>
            <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              @for (listing of properties.value.data; track listing.id) {
                <app-listing-card
                  [listing]="listing"
                  [types]="labels.kind === 'ready' ? labels.value.types : []"
                  [locations]="labels.kind === 'ready' ? labels.value.locations : []"
                  [currencies]="labels.kind === 'ready' ? labels.value.currencies : []"
                />
              } @empty {
                <p>{{ locale.t('empty') }}</p>
              }
            </div>
          </section>
        }
      }
      <section class="mt-6"><app-account-notifications [compact]="true" /></section>
    </section>
    <app-governorate-carousel />
  `,
})
export class MemberHome {
  protected readonly locale = inject(Locale);
  protected readonly permissions = inject(AuthPermissions);
  protected readonly store = inject(PreferencesStore);
  protected readonly notifications = inject(NotificationCount);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly market = inject(MarketApi);
  protected readonly catalog = toSignal(readState(this.market.displayCatalog), {
    requireSync: true,
  });
  protected readonly latest = this.permissions.has('seeker_workspace')
    ? () => null
    : toSignal(readState(this.market.listings({ per_page: '3' })), { requireSync: true });
  protected organization() {
    return this.auth.context()?.organization;
  }
  protected name() {
    const user = this.auth.user();
    return [user?.first_name, user?.last_name].filter(Boolean).join(' ') || user?.email;
  }
  protected search(state: SearchState) {
    void this.router.navigate(['/listings'], { queryParams: searchQuery(state) });
  }
}

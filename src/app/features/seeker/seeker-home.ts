import { Component, computed, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { of, switchMap } from 'rxjs';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { AuthService } from '../../core/auth/auth.service';
import { Locale } from '../../core/locale';
import { AccountMarketApi } from '../account/account-market-api';
import { NotificationCount } from '../account/notification-count';
import { readState } from '../public/read-state';
import { PreferenceSummary } from './preference-summary';
import { PreferencesStore } from './preferences-store';
import { Recommendations } from './recommendations';

@Component({
  imports: [RouterLink, PreferenceSummary, Recommendations],
  template: `
    <header class="card seeker-welcome">
      <div>
        <p class="muted">{{ locale.t('accountOverview') }}</p>
        <h1 class="text-3xl">
          {{ locale.t('seekerWelcome') }}
          <bdi>{{ auth.user()?.first_name }} {{ auth.user()?.last_name }}</bdi>
        </h1>
      </div>
      <a routerLink="/listings" class="button"
        ><i class="pi pi-search" aria-hidden="true"></i>{{ locale.t('browse') }}</a
      >
    </header>
    <div class="summary-grid my-4">
      @if (store.state()?.kind === 'ready') {
        <a routerLink="preferences" class="card"
          ><span class="muted">{{ locale.t('activePreferences') }}</span
          ><strong>{{ store.active().length }}</strong></a
        >
      }
      @if (notifications.unread() !== null) {
        <a routerLink="/account/notifications" class="card"
          ><span class="muted">{{ locale.t('unreadNotifications') }}</span
          ><strong>{{ notifications.unread() }}</strong></a
        >
      }
    </div>
    @if (store.state()?.kind === 'ready' && !store.active().length) {
      <section class="card grid gap-2 mb-4" aria-labelledby="seeker-setup">
        <h2 id="seeker-setup" class="text-xl">{{ locale.t('seekerSetup') }}</h2>
        <p>{{ locale.t(store.profiles().length ? 'noActivePreference' : 'noPreferences') }}</p>
        @if (
          !auth.user()?.first_name || !auth.user()?.last_name || !auth.user()?.profile?.country_id
        ) {
          <a routerLink="/account/profile" class="text-link">{{ locale.t('optionalProfile') }}</a>
        }
        <div class="flex flex-wrap gap-2">
          <a
            class="button"
            [routerLink]="store.profiles().length ? 'preferences' : 'preferences/new'"
            >{{ locale.t(store.profiles().length ? 'propertyPreferences' : 'preferenceCreate') }}</a
          >
        </div>
      </section>
    }
    @if (store.defaultProfile(); as preference) {
      <section class="card grid gap-3 mb-4">
        <h2 class="text-xl">
          {{ locale.t('currentPreference') }} · <bdi>{{ preference.name }}</bdi>
        </h2>
        <app-preference-summary [preference]="preference" />
        <div class="flex flex-wrap gap-2">
          <a class="button secondary" [routerLink]="['preferences', preference.id, 'edit']">{{
            locale.t('preferenceEdit')
          }}</a>
          <a class="button secondary" routerLink="preferences">{{
            locale.t('propertyPreferences')
          }}</a>
        </div>
      </section>
    }
    @if (store.profiles().length || store.state()?.kind !== 'ready') {
      <section class="mb-4"><app-seeker-recommendations [compact]="true" /></section>
    }
    @let activity = contacts();
    @if (permissions.has('contact_requests')) {
      <section class="card grid gap-2">
        <div class="section-heading">
          <h2 class="text-xl">{{ locale.t('recentContacts') }}</h2>
          <a class="text-link" routerLink="contact-requests">{{ locale.t('viewAll') }}</a>
        </div>
        @if (activity?.kind === 'ready') {
          @for (entry of activity.value.data; track entry.id) {
            <a class="text-link truncate" [routerLink]="['contact-requests', entry.id]"
              ><bdi>{{ entry.message }}</bdi></a
            >
          } @empty {
            <p>{{ locale.t('noContactRequests') }}</p>
          }
        } @else if (activity?.kind === 'error') {
          <p role="status">{{ locale.t(activity.error) }}</p>
        }
      </section>
    }
  `,
  styles: `
    .seeker-welcome {
      background: var(--light-teal);
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
    }
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr));
      gap: 0.75rem;
    }
    .summary-grid a {
      display: grid;
    }
    .summary-grid strong {
      font-size: 1.4rem;
      color: var(--primary-hover);
    }
  `,
})
export class SeekerHome {
  protected readonly locale = inject(Locale);
  protected readonly auth = inject(AuthService);
  protected readonly store = inject(PreferencesStore);
  protected readonly permissions = inject(AuthPermissions);
  protected readonly notifications = inject(NotificationCount);
  private readonly contactsApi = inject(AccountMarketApi);
  private readonly contactAccount = computed(() =>
    this.permissions.has('contact_requests') ? this.store.account() : null,
  );
  protected readonly contacts = toSignal(
    toObservable(this.contactAccount).pipe(
      switchMap((account) => (account ? readState(this.contactsApi.sentContacts(1, 3)) : of(null))),
    ),
  );
}

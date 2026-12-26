import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize, of, switchMap } from 'rxjs';
import { apiError } from '../../core/api/api-error';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { AuthService } from '../../core/auth/auth.service';
import { Feedback } from '../../core/feedback/feedback.service';
import { Locale } from '../../core/locale';
import { LoadingIndicator } from '../../shared/loading-indicator';
import { RequestFeedback } from '../../shared/request-feedback';
import { ListingCard } from '../public/listing-card';
import { MarketApi } from '../public/market-api';
import { readState } from '../public/read-state';
import { AccountMarketApi } from './account-market-api';

@Component({
  imports: [RouterLink, ListingCard, LoadingIndicator, RequestFeedback],
  template: `
    <h1 class="text-3xl mb-5">{{ locale.t('favorites') }}</h1>
    @let result = state();
    @if (permissions.has('listing_favorites')) {
      @if (result?.kind === 'error') {
        <app-request-feedback [message]="result.error" [canRetry]="true" (retry)="reload()" />
      } @else if (result?.kind === 'ready') {
        @let labels = catalog();
        <ul class="grid gap-3">
          @for (item of result.value.data; track item.id) {
            <li class="card favorite-row">
              @if (item.listing; as listing) {
                <app-listing-card
                  [listing]="listing"
                  [favoriteAction]="false"
                  [types]="labels.kind === 'ready' ? labels.value.types : []"
                  [locations]="labels.kind === 'ready' ? labels.value.locations : []"
                  [currencies]="labels.kind === 'ready' ? labels.value.currencies : []"
                />
              } @else {
                <p>{{ locale.t('resourceMissing') }}</p>
              }
              <button
                type="button"
                class="button secondary"
                [disabled]="pending()"
                (click)="remove(item.listing_id)"
              >
                <i class="pi pi-heart-fill" aria-hidden="true"></i>{{ locale.t('remove') }}
              </button>
            </li>
          } @empty {
            <li class="card">
              <p>{{ locale.t('noFavorites') }}</p>
              <a routerLink="/listings" class="text-link">{{ locale.t('browse') }}</a>
            </li>
          }
        </ul>
        @if (page() > 1 || result.value.links.next) {
          <div class="mt-4 flex gap-2">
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
              [disabled]="!result.value.links.next || page() >= 10000"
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
  `,
  styles: `
    .favorite-row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto;
      gap: 0.65rem;
      align-items: center;
    }
    app-listing-card {
      --listing-layout: grid;
    }
    @media (max-width: 550px) {
      .favorite-row {
        grid-template-columns: 1fr;
      }
    }
  `,
})
export class Favorites {
  protected readonly locale = inject(Locale);
  protected readonly permissions = inject(AuthPermissions);
  private readonly auth = inject(AuthService);
  private readonly api = inject(AccountMarketApi);
  private readonly feedback = inject(Feedback);
  private readonly destroy = inject(DestroyRef);
  protected readonly page = signal(1);
  protected readonly pending = signal(false);
  private readonly version = signal(0);
  private readonly query = computed(() => ({
    user: this.permissions.has('listing_favorites') ? this.auth.user()?.id : null,
    page: this.page(),
    version: this.version(),
  }));
  protected readonly state = toSignal(
    toObservable(this.query).pipe(
      switchMap(({ user, page }) => (user ? readState(this.api.favorites(page)) : of(null))),
    ),
  );
  protected readonly catalog = toSignal(readState(inject(MarketApi).displayCatalog), {
    requireSync: true,
  });

  protected reload() {
    this.version.update((version) => version + 1);
  }

  protected remove(id: number) {
    if (!this.permissions.has('listing_favorites') || this.pending()) return;
    this.pending.set(true);
    this.api
      .setFavorite(id, false)
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.pending.set(false)),
      )
      .subscribe({
        next: () => {
          this.reload();
          this.feedback.show('favoriteRemoved', 'success');
        },
        error: (error) => this.feedback.show(apiError(error), 'error'),
      });
  }
}

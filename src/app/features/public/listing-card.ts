import { Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Locale } from '../../core/locale';
import { FavoriteAction } from '../account/favorite-action';
import {
  catalogName,
  CatalogEntry,
  Currency,
  formatDecimal,
  Location,
  mediaPath,
  PublicListing,
} from './market.models';

@Component({
  selector: 'app-listing-card',
  imports: [RouterLink, FavoriteAction],
  templateUrl: './listing-card.html',
  styleUrl: './listing-card.css',
})
export class ListingCard {
  protected readonly locale = inject(Locale);
  readonly listing = input.required<PublicListing>();
  readonly favoriteAction = input(true);
  readonly matchScore = input<number | null>(null);
  readonly types = input<readonly CatalogEntry[]>([]);
  readonly locations = input<readonly Location[]>([]);
  readonly currencies = input<readonly Currency[]>([]);
  readonly from = input<Record<string, string | string[]>>({});
  protected readonly failedImage = signal<string | null>(null);
  protected readonly cover = computed(() => {
    const listing = this.listing();
    const media = [...(listing.media ?? [])].sort(
      (a, b) => Number(b.is_cover) - Number(a.is_cover) || a.sort_order - b.sort_order,
    );
    return media.find((item) => mediaPath(listing.slug, item, 'thumbnail'));
  });
  protected readonly image = computed(() => {
    const cover = this.cover();
    return cover && mediaPath(this.listing().slug, cover, 'thumbnail');
  });
  protected readonly typeName = computed(() =>
    catalogName(
      this.types().find((item) => item.id === this.listing().property_type_id),
      this.locale.current(),
    ),
  );
  protected readonly locationName = computed(() =>
    catalogName(
      this.locations().find((item) => item.id === this.listing().location_id),
      this.locale.current(),
    ),
  );
  protected readonly currency = computed(() =>
    this.currencies().find((item) => item.id === this.listing().currency_id),
  );
  protected readonly price = computed(() =>
    formatDecimal(this.listing().price, this.locale.current()),
  );
  protected readonly size = computed(() =>
    this.listing().total_area == null
      ? ''
      : formatDecimal(String(this.listing().total_area), this.locale.current()),
  );
}

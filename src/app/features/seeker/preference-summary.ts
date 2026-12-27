import { Component, computed, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';
import { Locale } from '../../core/locale';
import { MarketApi } from '../public/market-api';
import { catalogName, Location, formatDecimal } from '../public/market.models';
import { PreferenceWrite } from './seeker-api';

@Component({
  selector: 'app-preference-summary',
  template: `
    <dl class="preference-facts">
      <div>
        <dt>{{ locale.t('purpose') }}</dt>
        <dd>{{ locale.t(preference().purpose) }}</dd>
      </div>
      <div>
        <dt>{{ locale.t('type') }}</dt>
        <dd>{{ type() }}</dd>
      </div>
      <div>
        <dt>{{ locale.t('preferenceLocations') }}</dt>
        <dd>
          @for (id of preference().location_ids; track id) {
            <bdi class="place">{{ location(id) }}</bdi>
          }
        </dd>
      </div>
      @if (preference().min_price !== null || preference().max_price !== null) {
        <div>
          <dt>{{ locale.t('preferenceBudget') }}</dt>
          <dd>
            <bdi>{{ range(preference().min_price, preference().max_price) }} {{ currency() }}</bdi>
          </dd>
        </div>
      }
      @if (preference().min_area !== null || preference().max_area !== null) {
        <div>
          <dt>{{ locale.t('area') }}</dt>
          <dd>
            <bdi>{{ range(preference().min_area, preference().max_area) }}</bdi>
            {{ locale.t('m2') }}
          </dd>
        </div>
      }
    </dl>
  `,
  styles: `
    .preference-facts {
      display: flex;
      flex-wrap: wrap;
      column-gap: 1.5rem;
      row-gap: 0.6rem;
    }
    dt {
      color: var(--secondary-text);
      font-size: 0.85rem;
    }
    dd {
      font-weight: 700;
    }
    .place {
      display: inline-block;
      margin-inline-end: 0.45rem;
    }
  `,
})
export class PreferenceSummary {
  readonly preference = input.required<PreferenceWrite>();
  readonly selectedLocations = input<readonly Location[]>([]);
  protected readonly locale = inject(Locale);
  private readonly market = inject(MarketApi);
  private readonly catalogs = toSignal(this.market.displayCatalog.pipe(catchError(() => of(null))));
  protected readonly type = computed(
    () =>
      catalogName(
        this.catalogs()?.types.find((item) => item.id === this.preference().property_type_id),
        this.locale.current(),
      ) ?? this.locale.t('unavailableCatalogValue'),
  );
  protected readonly currency = computed(
    () =>
      this.catalogs()?.currencies.find((item) => item.id === this.preference().currency_id)?.code ??
      this.locale.t('unavailableCatalogValue'),
  );
  protected location(id: string) {
    const entry =
      this.selectedLocations().find((item) => item.id === id) ??
      this.catalogs()?.locations.find((item) => item.id === id);
    return catalogName(entry, this.locale.current()) ?? this.locale.t('unavailableCatalogValue');
  }
  protected range(min: string | null, max: string | null) {
    const format = (value: string) => formatDecimal(value, this.locale.current());
    if (min !== null && max !== null) return format(min) + ' – ' + format(max);
    return min !== null ? '≥ ' + format(min) : max !== null ? '≤ ' + format(max) : '';
  }
}

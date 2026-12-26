import { Component, inject, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { convertToParamMap } from '@angular/router';
import { Locale } from '../../core/locale';
import { MarketApi } from './market-api';
import { catalogName } from './market.models';
import { readState } from './read-state';
import { readSearch, searchError, SearchState } from './search-state';

@Component({
  selector: 'app-hero-search',
  imports: [ReactiveFormsModule],
  templateUrl: './hero-search.html',
  styleUrl: './hero-search.css',
})
export class HeroSearch {
  protected readonly locale = inject(Locale);
  private readonly api = inject(MarketApi);
  protected readonly form = inject(NonNullableFormBuilder).group({
    purpose: 'sale' as SearchState['purpose'],
    keyword: '',
    property_type_id: '',
    governorate: '',
    currency_id: '',
    min_price: '',
    max_price: '',
    rental_period: '',
  });
  protected readonly purposes = [
    { value: 'sale', label: 'sale' },
    { value: 'rent', label: 'rent' },
    { value: '', label: 'bothPurposes' },
  ] as const;
  protected readonly name = catalogName;
  protected readonly types = toSignal(readState(this.api.propertyTypes), { requireSync: true });
  protected readonly governorates = toSignal(readState(this.api.governorates), {
    requireSync: true,
  });
  protected readonly currencies = toSignal(readState(this.api.currencies), { requireSync: true });
  protected readonly validation = signal<ReturnType<typeof searchError>>(null);
  readonly apply = output<SearchState>();

  protected submit(price: HTMLDetailsElement) {
    const raw = this.form.getRawValue();
    const next = {
      ...readSearch(convertToParamMap({})),
      ...raw,
      keyword: raw.keyword.trim(),
      rental_period: raw.purpose === 'rent' ? raw.rental_period.trim() : '',
    };
    const error = searchError(next);
    this.validation.set(error);
    if (error === 'priceContext' || error === 'invalidRange') price.open = true;
    if (!error) this.apply.emit(next);
  }
}

import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, switchMap } from 'rxjs';
import { ApiService } from '../../core/api/api.service';
import { Envelope, requireSafeIds } from '../../core/api/models';
import { Page, PublicListing } from '../public/market.models';
import { AttributeOperator } from '../public/search-state';

export type Importance = 'required' | 'preferred' | 'optional';
export type Operand =
  number | string | boolean | readonly number[] | { min: string | number; max: string | number };
export interface PreferenceWrite {
  name?: string;
  purpose: 'sale' | 'rent';
  property_type_id: number;
  location_ids: readonly string[];
  currency_id: number | null;
  min_price: string | null;
  max_price: string | null;
  min_area: string | null;
  max_area: string | null;
  move_in_date: string | null;
  notes: string | null;
  is_active: boolean;
  attributes: readonly {
    attribute_id: number;
    operator: AttributeOperator;
    value: Operand;
    importance: Importance;
  }[];
  amenities: readonly { amenity_id: number; importance: Importance }[];
}
export interface Preference extends PreferenceWrite {
  id: number;
  name: string;
  is_default: boolean;
}
export interface MatchCriterion {
  key: string;
  importance: Importance;
}
export interface Recommendation extends PublicListing {
  preference_id: number;
  match_score: number;
  matched_criteria: readonly MatchCriterion[];
  unmatched_criteria: readonly MatchCriterion[];
  unknown_criteria: readonly MatchCriterion[];
}

const endpoint = '/api/v1/me/preferences';
const options = { headers: { Accept: 'application/json' }, transferCache: false, timeout: 10000 };

@Injectable({ providedIn: 'root' })
export class SeekerApi {
  private readonly http = inject(HttpClient);
  private readonly api = inject(ApiService);

  preferences() {
    return this.http.get<Envelope<readonly Preference[]>>(endpoint, options).pipe(
      map(({ data }) => {
        data.forEach((entry) => requireSafeIds(entry.id, entry.property_type_id));
        return data;
      }),
    );
  }

  preference(id: number) {
    requireSafeIds(id);
    return this.http.get<Envelope<Preference>>(endpoint + '/' + id, options).pipe(
      map(({ data }) => {
        requireSafeIds(data.id, data.property_type_id);
        if (data.id !== id) throw new Error('Unexpected preference identifier');
        return data;
      }),
    );
  }

  save(payload: Partial<PreferenceWrite>, id: number | null) {
    if (id !== null) requireSafeIds(id);
    return this.api
      .csrf()
      .pipe(
        switchMap(() =>
          id === null
            ? this.http.post<Envelope<Preference>>(endpoint, payload, options)
            : this.http.patch<Envelope<Preference>>(endpoint + '/' + id, payload, options),
        ),
      );
  }

  remove(id: number) {
    requireSafeIds(id);
    return this.api
      .csrf()
      .pipe(switchMap(() => this.http.delete<void>(endpoint + '/' + id, options)));
  }

  setDefault(id: number) {
    requireSafeIds(id);
    return this.api
      .csrf()
      .pipe(
        switchMap(() =>
          this.http.post<Envelope<Preference>>(endpoint + '/' + id + '/set-default', {}, options),
        ),
      );
  }

  recommendations(id: number, rentalPeriod: string, page = 1, perPage = 12) {
    requireSafeIds(id);
    return this.http
      .get<Page<Recommendation>>('/api/v1/me/recommended-listings', {
        ...options,
        params: {
          preference_id: id,
          page,
          per_page: perPage,
          sort: 'match_score_desc',
          ...(rentalPeriod ? { rental_period: rentalPeriod } : {}),
        },
      })
      .pipe(
        map((response) => {
          response.data.forEach((item) =>
            requireSafeIds(item.id, item.currency_id, item.preference_id),
          );
          return response;
        }),
      );
  }
}

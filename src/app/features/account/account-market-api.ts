import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, switchMap } from 'rxjs';
import { ApiService } from '../../core/api/api.service';
import { Envelope, requireSafeIds } from '../../core/api/models';
import { PublicListing } from '../public/market.models';

const options = { headers: { Accept: 'application/json' }, transferCache: false, timeout: 10000 };

export interface Favorite {
  id: number;
  listing_id: number;
  available: boolean;
  listing: PublicListing | null;
}

interface NotificationEntry {
  id: number;
  type: string;
  transition: string | null;
  created_at: string;
  read_at: string | null;
}

interface SentContactRequest {
  id: number;
  listing_id: number;
  status: 'new' | 'contacted' | 'closed';
  message: string;
  created_at: string;
}

@Injectable({ providedIn: 'root' })
export class AccountMarketApi {
  private readonly http = inject(HttpClient);
  private readonly api = inject(ApiService);

  favorites(page: number) {
    return this.http
      .get<Envelope<readonly Favorite[]> & { links: { next: string | null } }>(
        '/api/v1/me/favorites',
        { ...options, params: { page } },
      )
      .pipe(
        map((response) => {
          for (const item of response.data) requireSafeIds(item.id, item.listing_id);
          return response;
        }),
      );
  }

  setFavorite(listingId: number, save: boolean) {
    requireSafeIds(listingId);
    const url = '/api/v1/me/favorites/' + listingId;
    return this.api
      .csrf()
      .pipe(
        switchMap(() =>
          save
            ? this.http.put<Envelope<Favorite>>(url, {}, options)
            : this.http.delete<void>(url, options),
        ),
      );
  }

  notifications(page: number) {
    return this.http
      .get<Envelope<readonly NotificationEntry[]> & { next_page_url: string | null }>(
        '/api/v1/me/notifications',
        { ...options, params: { page } },
      )
      .pipe(
        map((response) => {
          for (const item of response.data) requireSafeIds(item.id);
          return response;
        }),
      );
  }

  readNotification(id?: number) {
    if (id !== undefined) requireSafeIds(id);
    return this.api
      .csrf()
      .pipe(
        switchMap(() =>
          id === undefined
            ? this.http.post<void>('/api/v1/me/notifications/read-all', {}, options)
            : this.http.patch<void>('/api/v1/me/notifications/' + id + '/read', {}, options),
        ),
      );
  }

  contact(listingId: number, message: string) {
    requireSafeIds(listingId);
    return this.api.csrf().pipe(
      switchMap(() =>
        this.http.post(
          '/api/v1/me/contact-requests',
          {
            listing_id: listingId,
            message,
            contact_method: 'email',
            share_contact: true,
          },
          options,
        ),
      ),
    );
  }

  sentContacts(page: number) {
    return this.http
      .get<Envelope<readonly SentContactRequest[]> & { links: { next: string | null } }>(
        '/api/v1/me/contact-requests',
        { ...options, params: { page } },
      )
      .pipe(
        map((response) => {
          for (const item of response.data) requireSafeIds(item.id, item.listing_id);
          return response;
        }),
      );
  }
}

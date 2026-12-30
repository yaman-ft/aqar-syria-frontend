import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, switchMap } from 'rxjs';
import { ApiService } from '../../core/api/api.service';
import { Envelope, requireSafeIds } from '../../core/api/models';
import { PublicListing } from '../public/market.models';

const options = { headers: { Accept: 'application/json' }, transferCache: false, timeout: 10000 };

export const reportReasons = {
  fraud: 'reportFraud',
  misleading_information: 'reportMisleading',
  duplicate_listing: 'reportDuplicate',
  inappropriate_content: 'reportInappropriate',
  incorrect_price: 'reportPrice',
  unavailable_property: 'reportUnavailable',
  other: 'reportOther',
} as const;
export type ReportReason = keyof typeof reportReasons;

export interface Favorite {
  id: number;
  listing_id: number;
  available: boolean;
  listing: PublicListing | null;
}

export interface NotificationEntry {
  personal_contact_request_id?: number | null;
  contact_request_id?: number | null;
  listing_id?: number | null;
  listing_title?: string | null;
  authorized_destination?: 'seeker_contact_request' | 'advertiser_contact_request' | null;
  id: number;
  type: string;
  transition: string | null;
  created_at: string;
  read_at: string | null;
}

interface SentContactRequest {
  decision?: import('../owner/owner-api').ContactDecision | null;
  approved_contact?: { channel: 'whatsapp'; url: string };
  id: number;
  listing_id: number;
  status: 'new' | 'contacted' | 'closed';
  message: string;
  created_at: string;
  contact_method: 'email';
  listing?: { title: string; slug: string } | null;
  status_changes?: readonly {
    from_status: SentContactRequest['status'] | null;
    to_status: SentContactRequest['status'];
    created_at: string;
  }[];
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

  favoriteStatus(ids: readonly number[]) {
    requireSafeIds(...ids);
    return this.http
      .get<Envelope<{ saved_listing_ids: readonly number[] }>>('/api/v1/me/favorites/status', {
        ...options,
        params: { 'listing_ids[]': ids },
      })
      .pipe(
        map(({ data }) => {
          requireSafeIds(...data.saved_listing_ids);
          return data.saved_listing_ids;
        }),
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
          for (const item of response.data) {
            requireSafeIds(item.id);
            if (item.contact_request_id !== undefined && item.contact_request_id !== null)
              requireSafeIds(item.contact_request_id);
            if (item.listing_id !== undefined && item.listing_id !== null)
              requireSafeIds(item.listing_id);
          }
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

  unreadNotifications() {
    return this.http
      .get<Envelope<{ unread_count: number }>>('/api/v1/me/notifications/unread-count', options)
      .pipe(map(({ data }) => data.unread_count));
  }

  sentContacts(page: number, perPage = 20) {
    return this.http
      .get<Envelope<readonly SentContactRequest[]> & { links: { next: string | null } }>(
        '/api/v1/me/contact-requests',
        { ...options, params: { page, per_page: perPage } },
      )
      .pipe(
        map((response) => {
          for (const item of response.data) requireSafeIds(item.id, item.listing_id);
          return response;
        }),
      );
  }

  sentContact(id: number) {
    requireSafeIds(id);
    return this.http
      .get<Envelope<SentContactRequest>>('/api/v1/me/contact-requests/' + id, options)
      .pipe(
        map(({ data }) => {
          requireSafeIds(data.id, data.listing_id);
          if (data.id !== id) throw new Error('Unexpected contact request identifier');
          return data;
        }),
      );
  }

  report(listingId: number, reason: ReportReason, description: string) {
    requireSafeIds(listingId);
    return this.api.csrf().pipe(
      switchMap(() =>
        this.http.post<unknown>(
          '/api/v1/me/reports',
          {
            listing_id: listingId,
            reason,
            ...(description ? { description } : {}),
          },
          options,
        ),
      ),
    );
  }
}

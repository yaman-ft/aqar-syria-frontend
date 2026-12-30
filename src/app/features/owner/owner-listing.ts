import { PublicLocationPreview } from './public-location-preview';
import { OwnerRequestState } from './owner-request-state';
import { HttpErrorResponse } from '@angular/common/http';
import { MarketApi } from '../public/market-api';
import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of, switchMap, throwError } from 'rxjs';
import {
  effectiveStatus,
  HistoryKind,
  historyKinds,
  HistoryPage,
  Listing,
  Media,
  Property,
  Reference,
} from './owner-api';
import { ownerLabel } from './owner-labels';
import { OwnerPage } from './owner-page';

@Component({
  imports: [OwnerRequestState, DatePipe, RouterLink, PublicLocationPreview],
  styleUrl: './owner.css',
  templateUrl: './owner-listing.html',
})
export class OwnerListing extends OwnerPage {
  private readonly market = inject(MarketApi);
  private readonly router = inject(Router);
  protected readonly id = Number(this.route.snapshot.paramMap.get('id'));
  protected readonly base = [this.workspace + '/listings', this.id];
  protected readonly historyMode = this.route.snapshot.data['history'] === true;
  protected readonly listing = signal<Listing | null>(null);
  protected readonly property = signal<Property | null>(null);
  protected readonly images = signal<Media[]>([]);
  protected readonly amenities = signal<Reference[]>([]);
  protected readonly types = signal<Reference[]>([]);
  protected readonly currencies = signal<Reference[]>([]);
  protected readonly history = signal<HistoryPage | null>(null);
  protected readonly pendingRenewal = signal(false);
  protected readonly reviewReason = signal<string | null>(null);
  protected readonly kinds = historyKinds;
  protected readonly historyLabels = {
    status: { ar: 'الحالة', en: 'Status' },
    prices: { ar: 'الأسعار', en: 'Prices' },
    reviews: { ar: 'المراجعات', en: 'Reviews' },
    renewals: { ar: 'التجديدات', en: 'Renewals' },
  };
  protected readonly kind = signal<HistoryKind>('status');
  protected readonly page = signal(1);
  protected readonly label = ownerLabel;
  private readonly revision = signal(0);
  private readonly now = signal(Date.now());
  protected readonly status = computed(() => {
    const listing = this.listing();
    return listing ? effectiveStatus(listing, this.now()) : 'draft';
  });
  protected readonly canRenew = computed(
    () =>
      this.manager() &&
      this.status() === 'expired' &&
      !this.pendingRenewal() &&
      this.property()?.availability_status === 'available' &&
      this.currencies().some(
        (currency) => currency.id === this.listing()?.currency_id && currency.is_active,
      ),
  );

  protected readonly remaining = computed(() => {
    const expires = this.listing()?.expires_at;
    if (!expires) return '';
    if (this.status() === 'expired') return this.tr('انتهت صلاحية الإعلان', 'Listing has expired');
    if (this.status() !== 'published') return '';
    const hours = Math.ceil((Date.parse(expires) - this.now()) / 3_600_000);
    const format = new Intl.RelativeTimeFormat(this.locale.current());
    return format.format(hours > 24 ? Math.ceil(hours / 24) : hours, hours > 24 ? 'day' : 'hour');
  });

  constructor() {
    super();
    const timer = window.setInterval(() => this.now.set(Date.now()), 60_000);
    this.destroy.onDestroy(() => window.clearInterval(timer));
    this.watch(
      () => {
        this.revision();
        const kind = this.kind();
        const page = this.page();
        return this.scoped(this.api.listing(this.id, this.organizationScope)).pipe(
          switchMap((listing) =>
            forkJoin({
              listing: of(listing),
              currencies: this.api.references('currencies'),
              publicDetail:
                this.organizationScope &&
                !this.historyMode &&
                effectiveStatus(listing) === 'published'
                  ? this.market
                      .details(listing.slug)
                      .pipe(
                        catchError((error) =>
                          error instanceof HttpErrorResponse && error.status === 404
                            ? of(null)
                            : throwError(() => error),
                        ),
                      )
                  : of(null),
              renewals:
                this.organizationScope &&
                !this.historyMode &&
                effectiveStatus(listing) === 'expired'
                  ? this.api.history(this.id, 'renewals', 1)
                  : of(null),
              history: this.historyMode ? this.api.history(this.id, kind, page) : of(null),
              property:
                this.historyMode || !this.manager()
                  ? of(null)
                  : this.organizationScope
                    ? this.scoped(this.api.managedProperty(listing.property_id)).pipe(
                        map((property) => ({ ...property, location_trail: [] })),
                      )
                    : this.api.property(listing.property_id),
              images:
                this.historyMode ||
                !this.manager() ||
                (this.organizationScope && listing.publication_status !== 'draft')
                  ? of([])
                  : listing.uses_media_snapshot
                    ? of(listing.reviewed_images ?? [])
                    : this.api.media(listing.property_id),
              amenities: this.historyMode ? of([]) : this.api.references('amenities'),
              types: this.historyMode ? of([]) : this.api.references('property-types'),
              reviews:
                !this.historyMode && listing.publication_status === 'rejected'
                  ? this.api.history(this.id, 'reviews', 1)
                  : of(null),
            }),
          ),
        );
      },
      (data) => {
        this.listing.set(
          data.publicDetail ? { ...data.listing, publicly_visible: true } : data.listing,
        );
        this.currencies.set(data.currencies);
        this.history.set(data.history);
        this.property.set(data.property);
        this.images.set(data.publicDetail ? [...data.publicDetail.media] : data.images);
        this.amenities.set(data.amenities);
        this.types.set(data.types);
        this.pendingRenewal.set(
          data.listing.latest_renewal === 'pending' ||
            data.renewals?.data.some((item) => item.status === 'pending') === true,
        );
        this.reviewReason.set(
          data.reviews?.data.find((item) => item.decision === 'rejected')?.reason ?? null,
        );
      },
    );
  }

  protected choose(kind: HistoryKind) {
    this.page.set(1);
    this.kind.set(kind);
  }
  protected reload() {
    this.error.set(null);
    this.now.set(Date.now());
    this.revision.update((value) => value + 1);
  }
  protected currency(id: number | undefined) {
    return this.currencies().find((currency) => currency.id === id)?.code ?? id;
  }
  protected thumbnail(listing: Listing, image: Media) {
    return listing.published_at && listing.publicly_visible && this.status() === 'published'
      ? '/api/v1/listings/' +
          encodeURIComponent(listing.slug) +
          '/media/' +
          encodeURIComponent(image.id) +
          '/thumbnail'
      : this.api.thumbnail(listing.property_id, image.id);
  }

  protected typeName(id: number) {
    const type = this.types().find((entry) => entry.id === id);
    return type ? this.name(type) : null;
  }

  protected act(action: 'submit' | 'renew' | 'close' | 'archive') {
    if (!this.manager() || !this.listing()) return;
    const messages = {
      submit: this.tr(
        'يتطلب الإعلان موافقة الإدارة. تبدأ مدة النشر البالغة 15 يوماً بعد الموافقة. هل تريد الإرسال؟',
        'The listing requires approval. Its 15-day publication period begins after approval. Submit?',
      ),
      renew: this.tr('هل تريد إرسال طلب تجديد للمراجعة؟', 'Send a renewal request for review?'),
      close: this.tr(
        'سيُغلق الإعلان ويبقى العقار محفوظاً. هل تريد المتابعة؟',
        'This closes the listing and preserves the property. Continue?',
      ),
      archive: this.tr(
        'ستتم أرشفة الإعلان مع حفظ العقار. هل تريد المتابعة؟',
        'This archives the listing and preserves the property. Continue?',
      ),
    };
    if (!window.confirm(messages[action])) return;
    if (action === 'close' || action === 'archive') {
      const reason = window
        .prompt(this.tr('اذكر السبب (500 حرف كحد أقصى)', 'Enter a reason (up to 500 characters)'))
        ?.trim();
      if (!reason) return;
      if (reason.length > 500) {
        this.error.set('invalid');
        return;
      }
      this.mutate(this.api.listingAction(this.id, action, reason), () => this.reload());
      return;
    }
    this.mutate(this.api.listingAction(this.id, action), () => this.reload());
  }

  protected remove() {
    if (
      this.manager() &&
      this.listing() &&
      window.confirm(this.tr('هل تريد حذف الإعلان؟', 'Delete this listing?'))
    ) {
      this.mutate(
        this.api.deleteListing(this.id),
        () => void this.router.navigate([this.workspace + '/listings']),
      );
    }
  }
}

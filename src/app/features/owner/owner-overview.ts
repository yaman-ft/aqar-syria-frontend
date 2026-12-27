import { OwnerRequestState } from './owner-request-state';
import { DatePipe } from '@angular/common';
import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { effectiveStatus, listingStates, Overview } from './owner-api';
import { ownerLabel } from './owner-labels';
import { OwnerPage } from './owner-page';

@Component({
  imports: [OwnerRequestState, RouterLink, DatePipe],
  styleUrl: './owner.css',
  templateUrl: './owner-overview.html',
})
export class OwnerOverview extends OwnerPage {
  protected readonly overview = signal<Overview | null>(null);
  protected readonly status = effectiveStatus;
  protected readonly states = listingStates;
  protected readonly label = ownerLabel;
  protected readonly metrics = [
    { key: 'properties', route: 'properties', ar: 'العقارات الشخصية', en: 'Personal properties' },
    { key: 'published', route: 'listings', ar: 'الإعلانات المتاحة للجمهور', en: 'Public listings' },
    { key: 'pending_review', route: 'listings', ar: 'بانتظار المراجعة', en: 'Awaiting review' },
    { key: 'expired', route: 'listings', ar: 'الإعلانات المنتهية', en: 'Expired listings' },
    { key: 'pending_renewals', route: 'renewals', ar: 'التجديدات المعلّقة', en: 'Pending renewals' },
    {
      key: 'new_contacts',
      route: 'contact-requests',
      ar: 'طلبات التواصل الجديدة',
      en: 'New contact requests',
    },
  ] as const;
  protected readonly groups = [
    { key: 'recent', ar: 'آخر التحديثات', en: 'Recent listing updates' },
    { key: 'attention', ar: 'إعلانات تحتاج إلى إجراء', en: 'Listings requiring attention' },
  ] as const;
  protected maxCount(data: Overview) {
    return Math.max(1, ...Object.values(data.status_distribution));
  }

  constructor() {
    super();
    this.watch(
      () => this.api.overview(),
      (result) => this.overview.set(result),
    );
  }
}

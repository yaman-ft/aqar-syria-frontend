import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, Subscription, switchMap } from 'rxjs';
import { ApiService } from '../../core/api/api.service';
import { apiError } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { OrganizationApi } from '../organizations/organization-api';
import { Locale } from '../../core/locale';

type ReviewStatus = 'pending_review' | 'verified' | 'rejected' | 'revoked';
interface Receipt {
  id: number;
  user_id: number | null;
  organization_id: number | null;
  property_id: string | null;
  created_at: string;
  status: ReviewStatus;
  reason: string | null;
  documents?: { id: number; mime: string; size: number }[];
}
const endpoint = '/api/v1/me/verifications';

@Component({
  selector: 'app-identity-review',
  imports: [DatePipe],
  host: { '(window:focus)': 'refresh()' },
  template: `
    @if (auth.marketplaceEligible()) {
      <section class="grid gap-3 border-t border-[var(--border)] pt-4">
        <h2 class="text-xl">
          {{
            property()
              ? locale.current() === 'ar'
                ? 'توثيق العقار'
                : 'Property verification'
              : locale.t(organization() ? 'organizationVerification' : 'identityReview')
          }}
        </h2>
        @if (problem(); as issue) {
          <p role="alert">{{ locale.t(issue) }}</p>
        }
        @if (loaded()) {
          <p role="status">
            {{ locale.t(currentStatus() ? labels[currentStatus()!] : 'identityUnverified') }}
          </p>
          @if (receipt(); as review) {
            <time>{{ review.created_at | date: 'medium' : undefined : locale.current() }}</time>
            @if (review.reason) {
              <p dir="auto" class="wrap-anywhere">{{ review.reason }}</p>
            }
            @for (document of review.documents ?? []; track document.id) {
              <a
                class="text-link"
                [href]="'/api/v1/verifications/' + review.id + '/documents/' + document.id"
                >{{ locale.t('identityDownload') }} <bdi>{{ $index + 1 }}</bdi></a
              >
            }
          }
          @if (
            !currentStatus() || currentStatus() === 'rejected' || currentStatus() === 'revoked'
          ) {
            <form class="grid gap-3" (submit)="submit($event, files)">
              <label class="field"
                >{{ locale.t('identityDocuments') }}
                <input
                  #files
                  type="file"
                  accept="image/jpeg,image/png,application/pdf"
                  multiple
                  required
                />
              </label>
              <button type="submit" class="button justify-self-start" [disabled]="pending()">
                {{ locale.t('identitySubmit') }}
              </button>
            </form>
          }
        }
        <button
          type="button"
          class="text-link justify-self-start min-h-11"
          [disabled]="pending()"
          (click)="refresh()"
        >
          {{ locale.t(pending() ? 'loading' : 'retry') }}
        </button>
      </section>
    }
  `,
})
export class IdentityReview {
  readonly organization = input<number | null>(null);
  readonly property = input<string | null>(null);
  protected readonly currentStatus = signal<ReviewStatus | null>(null);
  protected readonly auth = inject(AuthService);
  protected readonly locale = inject(Locale);
  private readonly http = inject(HttpClient);
  private readonly organizations = inject(OrganizationApi);
  private readonly api = inject(ApiService);
  private readonly destroy = inject(DestroyRef);
  protected readonly receipt = signal<Receipt | null>(null);
  protected readonly problem = signal<ReturnType<typeof apiError> | null>(null);
  protected readonly loaded = signal(false);
  protected readonly pending = signal(false);
  private request?: Subscription;
  private submitting = false;
  protected readonly labels = {
    pending_review: 'identityPending',
    verified: 'identityVerified',
    rejected: 'identityRejected',
    revoked: 'identityRevoked',
  } as const;

  constructor() {
    effect(() => {
      this.organization();
      this.property();
      const account = this.auth.marketplaceEligible() ? this.auth.user()?.id : null;
      untracked(() => {
        this.request?.unsubscribe();
        this.loaded.set(false);
        this.receipt.set(null);
        this.currentStatus.set(null);
        this.problem.set(null);
        if (account) this.refresh();
      });
    });
  }

  protected refresh() {
    const account = this.auth.user()?.id;
    const organization = this.organization();
    const property = this.property();
    if (!account || !this.auth.marketplaceEligible() || this.submitting) return;
    this.request?.unsubscribe();
    this.pending.set(true);
    this.problem.set(null);
    this.request = this.http
      .get<{ data: Receipt[]; verification_status?: ReviewStatus | 'unverified' }>(
        organization ? `/api/v1/organizations/${organization}/verifications` : endpoint,
        { params: { per_page: organization ? 30 : 50 }, transferCache: false },
      )
      .pipe(
        switchMap(({ data, verification_status }) => {
          this.currentStatus.set(
            verification_status && verification_status !== 'unverified'
              ? verification_status
              : null,
          );
          const receipt = data.find((item) =>
            property
              ? item.property_id === property
              : organization === null
                ? item.user_id === account
                : item.organization_id === organization,
          );
          return receipt
            ? this.http.get<{ data: Receipt | null }>(endpoint + '/' + receipt.id)
            : [{ data: null }];
        }),
        takeUntilDestroyed(this.destroy),
        finalize(() => this.pending.set(false)),
      )
      .subscribe({
        next: ({ data }) => {
          if (
            this.auth.user()?.id !== account ||
            this.organization() !== organization ||
            this.property() !== property
          )
            return;
          this.receipt.set(data);
          if (data && !organization) this.currentStatus.set(data.status);
          this.loaded.set(true);
        },
        error: (error) => this.problem.set(apiError(error)),
      });
  }

  protected submit(event: Event, input: HTMLInputElement) {
    event.preventDefault();
    const account = this.auth.user()?.id;
    const organization = this.organization();
    const property = this.property();
    if (!account || !this.auth.marketplaceEligible() || this.pending()) return;
    const files = Array.from(input.files ?? []);
    if (!files.length || files.length > 5 || files.some((file) => file.size > 10 * 1024 * 1024)) {
      this.problem.set('invalid');
      return;
    }
    const form = new FormData();
    for (const file of files) form.append('documents[]', file);
    this.submitting = true;
    this.pending.set(true);
    this.problem.set(null);
    this.request = this.api
      .csrf()
      .pipe(
        switchMap(() =>
          this.http.post<{ data: Receipt }>(
            property
              ? `/api/v1/advertiser/properties/${property}/verifications`
              : organization === null
                ? endpoint
                : `/api/v1/organizations/${organization}/verifications`,
            form,
          ),
        ),
        takeUntilDestroyed(this.destroy),
        finalize(() => {
          this.submitting = false;
          this.pending.set(false);
        }),
      )
      .subscribe({
        next: ({ data }) => {
          if (
            this.auth.user()?.id !== account ||
            this.organization() !== organization ||
            this.property() !== property
          )
            return;
          this.receipt.set(data);
          if (data && !organization) this.currentStatus.set(data.status);
          this.currentStatus.set(data.status);
          if (organization) this.organizations.refreshProfile();
          input.value = '';
        },
        error: (error) => this.problem.set(apiError(error)),
      });
  }
}

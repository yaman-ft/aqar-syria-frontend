import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { Listing, ListingInput, PropertySummary, Reference } from './owner-api';
import { OwnerEditor } from './owner-editor';
import { OwnerRequestState } from './owner-request-state';

@Component({
  imports: [OwnerRequestState, ReactiveFormsModule, RouterLink],
  styleUrl: './owner.css',
  templateUrl: './listing-editor.html',
})
export class ListingEditor extends OwnerEditor {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly router = inject(Router);
  protected readonly id = this.route.snapshot.paramMap.has('id')
    ? Number(this.route.snapshot.paramMap.get('id'))
    : null;
  protected readonly editable = signal(false);
  protected readonly currencies = signal<Reference[]>([]);
  protected readonly properties = signal<PropertySummary[]>([]);
  protected readonly page = signal(1);
  protected readonly next = signal(false);
  protected readonly form = this.fb.group({
    property_id: '',
    title: ['', [Validators.required, Validators.maxLength(160)]],
    description: ['', [Validators.required, Validators.maxLength(10000)]],
    purpose: this.fb.control<ListingInput['purpose']>('sale'),
    price: [
      '',
      [Validators.required, Validators.pattern(/^\d{1,12}(?:\.\d{1,2})?$/), Validators.min(0.01)],
    ],
    currency_id: this.fb.control<number | null>(null, Validators.required),
    advertiser_relationship: ['', [Validators.required, Validators.maxLength(100)]],
    rental_period: ['', Validators.maxLength(50)],
    is_negotiable: false,
  });

  constructor() {
    super();
    const requestedProperty = this.route.snapshot.queryParamMap.get('property');
    this.watch(
      () =>
        forkJoin({
          currencies: this.api.references('currencies'),
          listing: this.id !== null ? this.api.listing(this.id) : of(null),
          property: !this.id && requestedProperty ? this.api.property(requestedProperty) : of(null),
        }),
      (result) => {
        this.currencies.set(result.currencies);
        if (result.property) {
          this.form.controls.property_id.setValue(result.property.id);
          this.properties.update((properties) =>
            this.merge(
              properties,
              result.property
                ? [
                    {
                      ...result.property,
                      location: result.property.location_trail.at(-1) ?? null,
                      cover_id: null,
                      verification_status: null,
                    },
                  ]
                : [],
            ),
          );
        }
        if (result.listing) this.restore(result.listing);
      },
    );
    if (this.id === null)
      this.watch(
        () => this.api.properties(this.page()),
        (result) => {
          const current = this.properties().filter(
            (property) => property.id === this.form.controls.property_id.value,
          );
          this.properties.set(this.merge(result.data, current));
          this.next.set(!!result.next_page_url);
        },
      );
  }

  protected dirty() {
    return this.form.dirty;
  }

  protected save() {
    const { currency_id, property_id, rental_period, ...rest } = this.form.getRawValue();
    if (this.form.invalid || !currency_id || (!this.id && !property_id)) {
      this.error.set('invalid');
      this.form.markAllAsTouched();
      return;
    }
    const input: ListingInput = {
      ...rest,
      currency_id,
      rental_period: rest.purpose === 'rent' ? rental_period || null : null,
    };
    this.mutate(
      this.api.saveListing(this.id ? input : { ...input, property_id }, this.id ?? undefined),
      (listing) => {
        this.form.markAsPristine();
        void this.router.navigate(['/account/owner/listings', listing.id]);
      },
    );
  }

  private restore(listing: Listing) {
    this.editable.set(
      listing.publication_status === 'draft' || listing.publication_status === 'rejected',
    );
    if (!this.editable()) this.error.set('conflict');
    this.form.reset({ ...listing, rental_period: listing.rental_period ?? '' });
  }

  private merge(properties: PropertySummary[], additional: PropertySummary[]) {
    return [
      ...new Map(
        [...properties, ...additional].map((property) => [property.id, property]),
      ).values(),
    ];
  }
}

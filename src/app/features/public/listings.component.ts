import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { apiError } from '../../core/api/api-error';
import { ApiService } from '../../core/api/api.service';
import { Listing } from '../../core/api/models';
import { Locale } from '../../core/locale';
import { ApiFeedbackComponent } from '../../shared/api-feedback.component';

@Component({
  imports: [ApiFeedbackComponent],
  template: `
    <section class="container py-12">
      <h1 class="mb-6 text-3xl font-bold">{{ locale.t('listings') }}</h1>
      @if (loading()) {
        <p role="status">{{ locale.t('loading') }}</p>
      } @else if (error(); as message) {
        <app-api-feedback [message]="message" />
        <button class="button" type="button" (click)="load()">{{ locale.t('retry') }}</button>
      } @else {
        <ul class="grid gap-4 sm:grid-cols-2">
          @for (listing of listings(); track listing.id) {
            <li class="card">
              <h2 dir="auto" class="font-bold">{{ listing.title }}</h2>
            </li>
          } @empty {
            <li>{{ locale.t('empty') }}</li>
          }
        </ul>
      }
    </section>
  `,
})
export class ListingsComponent implements OnInit {
  protected readonly locale = inject(Locale);
  private readonly api = inject(ApiService);
  private readonly destroy = inject(DestroyRef);
  protected readonly listings = signal<readonly Listing[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<ReturnType<typeof apiError> | null>(null);

  ngOnInit() {
    this.load();
  }

  protected load() {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .listings()
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe({
        next: (listings) => {
          this.listings.set(listings);
          this.loading.set(false);
        },
        error: (error) => {
          this.error.set(apiError(error));
          this.loading.set(false);
        },
      });
  }
}

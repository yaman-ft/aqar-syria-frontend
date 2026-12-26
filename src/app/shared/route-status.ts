import { Component, effect, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Locale } from '../core/locale';
import { Seo } from '../core/seo';

type Status = 'forbidden' | 'sessionUnavailable' | 'resourceMissing';

@Component({
  imports: [RouterLink],
  template: `
    <main class="market-container section">
      <div class="empty-panel">
        <h1 class="text-3xl">{{ locale.t(status) }}</h1>
        <div class="flex flex-wrap justify-center gap-3 mt-5">
          @if (status === 'sessionUnavailable') {
            <a class="button" routerLink="/dashboard">{{ locale.t('retry') }}</a>
          }
          <a class="button secondary" routerLink="/">{{ locale.t('home') }}</a>
        </div>
      </div>
    </main>
  `,
})
export class RouteStatus {
  protected readonly locale = inject(Locale);
  protected readonly status = inject(ActivatedRoute).snapshot.data['status'] as Status;

  constructor() {
    const seo = inject(Seo);
    effect(() =>
      seo.set({
        title: this.locale.t(this.status),
        description: '',
        path:
          this.status === 'sessionUnavailable'
            ? '/service-unavailable'
            : this.status === 'forbidden'
              ? '/forbidden'
              : '/404',
      }),
    );
  }
}

import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { convertToParamMap, RouterLink } from '@angular/router';
import { Locale } from '../../core/locale';
import { LoadingIndicator } from '../../shared/loading-indicator';
import { RequestFeedback } from '../../shared/request-feedback';
import { MarketApi } from './market-api';
import { catalogName } from './market.models';
import { readState } from './read-state';
import { readSearch, searchQuery } from './search-state';

const photos: Readonly<Record<string, string>> = {
  'sy-aleppo-governorate': '/governorates/aleppo.jpg',
  'sy-damascus-governorate': '/governorates/damascus.jpg',
  'sy-daraa-governorate': '/governorates/daraa.jpg',
  'sy-deir-ez-zor-governorate': '/governorates/deir-ez-zor.jpg',
  'sy-hama-governorate': '/governorates/hama.jpg',
  'sy-hasakah-governorate': '/governorates/hasakah.jpg',
  'sy-homs-governorate': '/governorates/homs.jpg',
  'sy-idlib-governorate': '/governorates/idlib.jpg',
  'sy-latakia-governorate': '/governorates/latakia.jpg',
  'sy-quneitra-governorate': '/governorates/quneitra.jpg',
  'sy-raqqa-governorate': '/governorates/raqqa.jpg',
  'sy-rif-dimashq-governorate': '/governorates/rif-dimashq.jpg',
  'sy-suwayda-governorate': '/governorates/suwayda.jpg',
  'sy-tartus-governorate': '/governorates/tartus.jpg',
};

@Component({
  selector: 'app-governorate-carousel',
  imports: [RouterLink, LoadingIndicator, RequestFeedback],
  template: `
    <section class="market-container section" aria-labelledby="governorate-title">
      <div class="section-heading">
        <h2 id="governorate-title">{{ locale.t('exploreGovernorates') }}</h2>
        @if (catalog().kind === 'ready') {
          <div class="controls">
            <button
              type="button"
              class="button secondary"
              [attr.aria-label]="locale.t('prev')"
              (click)="scroll(strip, -1)"
            >
              <i class="pi pi-chevron-left" aria-hidden="true"></i>
            </button>
            <button
              type="button"
              class="button secondary"
              [attr.aria-label]="locale.t('next')"
              (click)="scroll(strip, 1)"
            >
              <i class="pi pi-chevron-right" aria-hidden="true"></i>
            </button>
          </div>
        }
      </div>
      @let state = catalog();
      @if (state.kind === 'loading') {
        <app-loading-indicator />
      } @else if (state.kind === 'error') {
        <app-request-feedback [message]="state.error" />
      }
      <ul class="strip" #strip>
        @if (state.kind === 'ready') {
          @for (item of state.value; track item.id) {
            <li>
              <a routerLink="/listings" [queryParams]="query(item.id)">
                @if (photos[item.code]; as photo) {
                  <img
                    [src]="photo"
                    alt=""
                    width="480"
                    height="300"
                    loading="lazy"
                    decoding="async"
                  />
                } @else {
                  <i class="pi pi-map-marker" aria-hidden="true"></i>
                }
                <bdi>{{ name(item, locale.current()) }}</bdi>
              </a>
            </li>
          }
        }
        <li>
          <a routerLink="/listings"
            ><i class="pi pi-map" aria-hidden="true"></i>{{ locale.t('allGovernorates') }}</a
          >
        </li>
      </ul>
      <a class="muted text-sm text-link" href="/licenses/governorate-photographs.md">
        {{ locale.current() === 'ar' ? 'مصادر الصور' : 'Photo credits' }}
      </a>
    </section>
  `,
  styles: ':host-context([dir=rtl]) .controls i { transform: scaleX(-1); }',
  styleUrl: './governorate-carousel.css',
})
export class GovernorateCarouselComponent {
  protected readonly locale = inject(Locale);
  protected readonly catalog = toSignal(readState(inject(MarketApi).governorates), {
    requireSync: true,
  });
  protected readonly photos = photos;
  protected readonly name = catalogName;
  private readonly initial = readSearch(convertToParamMap({}));

  protected query(id: string) {
    return searchQuery({ ...this.initial, governorate: id });
  }

  protected scroll(strip: HTMLElement, step: number) {
    const direction = this.locale.current() === 'ar' ? -1 : 1;
    strip.scrollBy({ left: direction * step * strip.clientWidth * 0.8 });
  }
}

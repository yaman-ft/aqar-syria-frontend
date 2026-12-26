import { Component, inject } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Locale } from '../core/locale';
import { BrandLogo } from '../shared/brand-logo';
import { MarketHeader } from './market-header';

@Component({
  imports: [RouterOutlet, RouterLink, MarketHeader, BrandLogo],
  styles: ':host{display:flex;flex-direction:column;min-block-size:100dvh}main{flex:1}',
  template: `
    <app-market-header />
    <main id="main-content" tabindex="-1"><router-outlet /></main>
    <footer class="border-t border-[var(--border)] bg-white py-10">
      <div class="market-container flex flex-wrap items-start justify-between gap-6">
        <div>
          <a routerLink="/"><app-brand-logo /></a>
          <p class="muted mt-2">{{ locale.t('homeText') }}</p>
        </div>
        <nav
          class="flex flex-wrap items-center gap-x-5 gap-y-2"
          [attr.aria-label]="locale.t('footerNav')"
        >
          <a routerLink="/listings">{{ locale.t('listings') }}</a>
          <a routerLink="/listings" [queryParams]="{ purpose: 'sale' }">{{ locale.t('sale') }}</a>
          <a routerLink="/listings" [queryParams]="{ purpose: 'rent' }">{{ locale.t('rent') }}</a>
          <a routerLink="/map">{{ locale.t('map') }}</a>
        </nav>
      </div>
    </footer>
  `,
})
export class PublicLayout {
  protected readonly locale = inject(Locale);
}

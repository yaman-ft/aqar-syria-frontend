import { DOCUMENT } from '@angular/common';
import { afterNextRender, Component, DestroyRef, inject, input, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { Locale } from '../core/locale';
import { BrandLogo } from '../shared/brand-logo';

@Component({
  selector: 'app-market-header',
  imports: [RouterLink, RouterLinkActive, BrandLogo],
  templateUrl: './market-header.html',
  styleUrl: './market-header.css',
  host: { '[class.account-header]': 'compact()' },
})
export class MarketHeader {
  protected readonly locale = inject(Locale);
  protected readonly auth = inject(AuthService);
  readonly compact = input(false);
  protected readonly expanded = signal(false);
  protected readonly scrolled = signal(false);

  constructor() {
    const window = inject(DOCUMENT).defaultView;
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      if (!window) return;
      const update = () => this.scrolled.set(window.scrollY > 54);
      update();
      window.addEventListener('scroll', update, { passive: true });
      destroy.onDestroy(() => window.removeEventListener('scroll', update));
    });
  }
}

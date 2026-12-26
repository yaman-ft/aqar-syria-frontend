import { Component, effect, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterOutlet } from '@angular/router';
import { Locale } from '../core/locale';
import { Seo } from '../core/seo';
import { MarketHeader } from './market-header';

@Component({
  imports: [RouterOutlet, MarketHeader],
  template:
    '<app-market-header /><main id="main-content" tabindex="-1" class="min-h-[82vh]"><router-outlet /></main>',
})
export class AccountLayout {
  constructor() {
    const locale = inject(Locale);
    const seo = inject(Seo);
    const route = inject(ActivatedRoute);
    const router = inject(Router);
    effect(() => {
      router.lastSuccessfulNavigation();
      const child = route.firstChild?.snapshot.routeConfig?.path;
      const resetLink = route.snapshot.routeConfig?.path === 'reset-password';
      const path = resetLink ? '/reset-password' : '/auth/' + (child || 'login');
      seo.set({
        title: locale.t(
          child === 'signup'
            ? 'signup'
            : (child && child !== 'login') || resetLink
              ? 'forgotPassword'
              : 'login',
        ),
        description: '',
        path,
      });
    });
  }
}

import { Component, effect, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterOutlet } from '@angular/router';
import { Locale } from '../core/locale';
import { Seo } from '../core/seo';
import { MarketHeader } from './market-header';

@Component({
  imports: [RouterOutlet, MarketHeader],
  template:
    '<app-market-header [compact]="true" /><main id="main-content" tabindex="-1" class="min-h-[82vh]"><router-outlet /></main>',
})
export class AccountLayout {
  constructor() {
    const locale = inject(Locale);
    const seo = inject(Seo);
    const route = inject(ActivatedRoute);
    const router = inject(Router);
    effect(() => {
      router.lastSuccessfulNavigation();
      const path =
        route.snapshot.routeConfig?.path === 'dashboard'
          ? '/dashboard'
          : route.firstChild?.snapshot.routeConfig?.path === 'signup'
            ? '/auth/signup'
            : '/auth/login';
      seo.set({
        title: locale.t(
          path === '/dashboard' ? 'dashboard' : path === '/auth/signup' ? 'signup' : 'login',
        ),
        description: '',
        path,
      });
    });
  }
}

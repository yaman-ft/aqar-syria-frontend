import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Locale } from '../../core/locale';

@Component({
  imports: [RouterLink],
  template: `
    <section class="container py-20 sm:py-32">
      <h1 class="max-w-3xl text-4xl font-extrabold sm:text-6xl">{{ locale.t('homeTitle') }}</h1>
      <p class="mb-8 mt-4 text-lg">{{ locale.t('homeText') }}</p>
      <a class="button" routerLink="/listings">{{ locale.t('browse') }}</a>
    </section>
  `,
})
export class HomeComponent {
  protected readonly locale = inject(Locale);
}

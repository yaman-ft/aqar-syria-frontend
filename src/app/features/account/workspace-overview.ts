import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { Locale } from '../../core/locale';

@Component({
  imports: [RouterLink],
  template: `
    <h1 class="mb-5 text-3xl">{{ locale.t(seeker ? 'seekerWorkspace' : 'ownerWorkspace') }}</h1>
    <section class="card grid gap-3">
      <h2>{{ locale.t('accountOverview') }}</h2>
      @if (seeker) {
        <a class="button justify-self-start" routerLink="/listings">{{ locale.t('browse') }}</a>
        @if (permissions.has('listing_favorites')) {
          <a class="text-link" routerLink="/account/favorites">{{ locale.t('favorites') }}</a>
        }
      } @else {
        <p class="muted">{{ locale.t('ownerWorkspaceIntro') }}</p>
      }
      <a class="text-link" routerLink="/account/profile">{{ locale.t('profile') }}</a>
      <a class="text-link" routerLink="/account/notifications">{{ locale.t('notifications') }}</a>
    </section>
  `,
})
export class WorkspaceOverview {
  protected readonly locale = inject(Locale);
  protected readonly permissions = inject(AuthPermissions);
  protected readonly seeker = inject(ActivatedRoute).snapshot.data['workspace'] === 'seeker';
}

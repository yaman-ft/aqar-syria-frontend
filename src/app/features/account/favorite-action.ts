import { Component, computed, effect, inject, input, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { AuthService } from '../../core/auth/auth.service';
import { Locale } from '../../core/locale';
import { FavoriteState } from './favorite-state';

@Component({
  selector: 'app-favorite-action',
  imports: [RouterLink],
  template: `
    @if (permissions.has('listing_favorites')) {
      <button
        type="button"
        class="button secondary favorite"
        [attr.aria-label]="
          locale.t(status() === 'error' ? 'retry' : saved() ? 'remove' : 'save') + ' · ' + title()
        "
        [attr.aria-pressed]="saved()"
        [disabled]="pending() || status() === null"
        (click)="toggle()"
      >
        <i
          class="pi"
          [class.pi-heart]="!saved()"
          [class.pi-heart-fill]="saved()"
          aria-hidden="true"
        ></i>
      </button>
    } @else if (auth.state().kind === 'guest') {
      <a
        routerLink="/auth/login"
        [queryParams]="{ returnUrl: router.url }"
        class="button secondary favorite"
        [attr.aria-label]="locale.t('login') + ' · ' + locale.t('save')"
      >
        <i class="pi pi-heart" aria-hidden="true"></i>
      </a>
    }
  `,
  styles: `
    .favorite {
      min-inline-size: 44px;
      padding-inline: 0.6rem;
    }
    [aria-pressed='true'] {
      color: var(--primary-hover);
      background: var(--mist);
    }
  `,
})
export class FavoriteAction {
  readonly listingId = input.required<number>();
  readonly title = input.required<string>();
  protected readonly permissions = inject(AuthPermissions);
  protected readonly auth = inject(AuthService);
  protected readonly router = inject(Router);
  protected readonly locale = inject(Locale);
  private readonly favorites = inject(FavoriteState);
  protected readonly status = computed(() => this.favorites.status(this.listingId()));
  protected readonly saved = computed(() =>
    typeof this.status() === 'boolean' ? this.status() === true : null,
  );
  protected readonly pending = computed(() => this.favorites.pending(this.listingId()));

  constructor() {
    effect(() => {
      const id = this.listingId();
      if (this.permissions.has('listing_favorites') && !this.auth.pending())
        untracked(() => this.favorites.lookup(id));
    });
  }

  protected toggle() {
    const status = this.status();
    if (status === 'error') this.favorites.retry(this.listingId());
    else if (status !== null) this.favorites.set(this.listingId(), !status);
  }
}

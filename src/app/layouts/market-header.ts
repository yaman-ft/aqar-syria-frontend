import { Component, inject, input, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { AuthPermissions } from '../core/auth/auth-permissions';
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
  protected readonly permissions = inject(AuthPermissions);
  readonly compact = input(false);
  protected readonly expanded = signal(false);
}

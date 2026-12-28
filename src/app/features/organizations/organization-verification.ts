import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { AuthService } from '../../core/auth/auth.service';
import { Locale } from '../../core/locale';
import { IdentityReview } from '../account/identity-review';

@Component({
  imports: [IdentityReview, RouterLink],
  template: `
    <h1 class="text-3xl mb-4">{{ locale.t('organizationVerification') }}</h1>
    <a class="text-link" routerLink="/account/organization">{{
      locale.t('organizationWorkspace')
    }}</a>
    @if (auth.context(); as context) {
      @if (
        permissions.hasOrganizationRole('company_admin') ||
        permissions.hasOrganizationRole('developer')
      ) {
        @for (id of [context.organization.id]; track id) {
          <section class="card mt-4">
            <p class="mb-3">
              {{
                locale.current() === 'ar'
                  ? context.organization.name_ar
                  : context.organization.name_en
              }}
            </p>
            <app-identity-review [organization]="id" />
          </section>
        }
      } @else {
        <p>{{ locale.t('forbidden') }}</p>
      }
    }
  `,
})
export class OrganizationVerification {
  protected readonly auth = inject(AuthService);
  protected readonly locale = inject(Locale);
  protected readonly permissions = inject(AuthPermissions);
}

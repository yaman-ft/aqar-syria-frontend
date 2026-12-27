import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  imports: [RouterOutlet],
  template: `
    @if (permissions.has('owner_workspace') && auth.user(); as account) {
      @for (id of [account.id]; track id) {
        <router-outlet />
      }
    }
  `,
})
export class OwnerShell {
  protected readonly permissions = inject(AuthPermissions);
  protected readonly auth = inject(AuthService);
}

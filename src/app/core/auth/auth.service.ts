import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, defer, finalize, map, of, switchMap, tap } from 'rxjs';
import { apiError } from '../api/api-error';
import { ApiService } from '../api/api.service';
import { OrganizationContext, User } from '../api/models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly currentUser = signal<User | null>(null);
  private readonly currentContext = signal<OrganizationContext | null>(null);
  private generation = 0;
  private mutating = false;

  readonly user = this.currentUser.asReadonly();
  readonly context = this.currentContext.asReadonly();
  readonly marketplaceEligible = computed(() => Boolean(this.user()?.email_verified_at));

  refresh() {
    return defer(() => {
      if (this.mutating) return of(this.user());
      const generation = ++this.generation;
      this.currentContext.set(null);
      return this.api.me().pipe(
        switchMap((user) => {
          if (!user.email_verified_at) return of({ user, context: null });
          return this.api.organizationContext().pipe(
            map((context) => ({ user, context })),
            catchError((error) => {
              if (apiError(error) === 'guest' || apiError(error) === 'forbidden') {
                return this.api.me().pipe(map((fresh) => ({ user: fresh, context: null })));
              }
              return of({ user, context: null });
            }),
          );
        }),
        map(({ user, context }) => {
          if (generation !== this.generation) return this.user();
          this.currentUser.set(user);
          if (
            context?.membership.user_id === user.id &&
            context.membership.organization_id === context.organization.id &&
            context.membership.membership_status === 'active'
          ) {
            this.currentContext.set(context);
          }
          return user;
        }),
        catchError(() => {
          if (generation === this.generation) this.clear();
          return of(this.user());
        }),
      );
    });
  }

  login(email: string, password: string) {
    return defer(() => {
      this.mutating = true;
      this.clear();
      return this.api.csrf().pipe(
        switchMap(() => this.api.login(email, password)),
        switchMap(() => {
          this.mutating = false;
          return this.refresh();
        }),
        finalize(() => {
          this.mutating = false;
        }),
      );
    });
  }

  logout() {
    return defer(() => {
      this.mutating = true;
      this.clear();
      return this.api.csrf().pipe(
        switchMap(() => this.api.logout()),
        finalize(() => {
          this.mutating = false;
        }),
        tap({ error: () => this.clear() }),
      );
    });
  }

  private clear() {
    ++this.generation;
    this.currentUser.set(null);
    this.currentContext.set(null);
  }
}

import { computed, inject, Injectable, signal } from '@angular/core';
import {
  catchError,
  concat,
  defer,
  EMPTY,
  finalize,
  ignoreElements,
  map,
  Observable,
  of,
  shareReplay,
  switchMap,
  tap,
  throwError,
} from 'rxjs';
import { apiError } from '../api/api-error';
import { ApiService } from '../api/api.service';
import { OrganizationContext, User } from '../api/models';

export type AuthState =
  | { kind: 'initializing' | 'guest' | 'forbidden' | 'unavailable' }
  | { kind: 'unverified' | 'authenticated'; user: User };

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiService);
  private readonly session = signal<AuthState>({ kind: 'initializing' });
  private readonly currentContext = signal<OrganizationContext | null>(null);
  private readonly contextIssue = signal(false);
  private readonly changingContext = signal(false);
  private readonly operation = signal<'login' | 'logout' | null>(null);
  private revision = 0;
  private contextRevision = 0;
  private refreshRequest?: Observable<User | null>;
  private contextRequest?: Observable<OrganizationContext | null>;
  private loginRequest?: Observable<User | null>;
  private logoutRequest?: Observable<unknown>;

  readonly state = this.session.asReadonly();
  readonly pending = this.operation.asReadonly();
  readonly user = computed(() => {
    const state = this.state();
    return 'user' in state ? state.user : null;
  });
  readonly context = this.currentContext.asReadonly();
  readonly contextUnavailable = this.contextIssue.asReadonly();
  readonly contextPending = this.changingContext.asReadonly();
  readonly marketplaceEligible = computed(() => this.state().kind === 'authenticated');

  acceptProfile(user: User) {
    const state = this.state();
    if (
      state.kind !== 'authenticated' ||
      state.user.id !== user.id ||
      this.operation() ||
      user.status !== 'active' ||
      !user.email_verified_at ||
      user.authorization_roles.includes('website_admin')
    )
      return false;
    ++this.revision;
    this.refreshRequest = undefined;
    if (this.lostOrganizationAccess(state.user, user)) this.clearContext();
    this.session.set({ kind: 'authenticated', user });
    return true;
  }

  refresh() {
    return defer(() => {
      if (this.operation()) return of(null);
      if (this.refreshRequest) return this.refreshRequest;
      const revision = this.revision;
      const request: Observable<User | null> = this.readSession(revision).pipe(
        finalize(() => {
          if (this.refreshRequest === request) this.refreshRequest = undefined;
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
      this.refreshRequest = request;
      return request;
    });
  }

  refreshContext() {
    return defer(() => {
      const account = this.user();
      if (!account || !this.marketplaceEligible() || this.contextPending()) return of(null);
      if (this.contextRequest) return this.contextRequest;
      const revision = this.revision;
      const contextRevision = this.contextRevision;
      const request: Observable<OrganizationContext | null> = this.api.organizationContext().pipe(
        map((context) => {
          if (
            revision !== this.revision ||
            contextRevision !== this.contextRevision ||
            this.user()?.id !== account.id
          )
            return null;
          this.contextIssue.set(false);
          return this.acceptContext(context, account.id);
        }),
        catchError(() => {
          if (
            revision === this.revision &&
            contextRevision === this.contextRevision &&
            this.user()?.id === account.id
          ) {
            this.currentContext.set(null);
            this.contextIssue.set(true);
          }
          return of(null);
        }),
        finalize(() => {
          if (this.contextRequest === request) this.contextRequest = undefined;
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
      this.contextRequest = request;
      return request;
    });
  }

  selectOrganization(id: number | null) {
    return defer(() => {
      const owner = this.user();
      if (!owner || !this.marketplaceEligible() || this.contextPending()) return EMPTY;
      this.clearContext();
      const revision = this.contextRevision;
      this.changingContext.set(true);
      return this.api.csrf().pipe(
        switchMap(() =>
          revision === this.contextRevision ? this.api.selectOrganization(id) : EMPTY,
        ),
        tap((context) => {
          if (revision === this.contextRevision) this.acceptContext(context, owner.id);
        }),
        catchError(() => {
          if (revision === this.contextRevision) this.contextIssue.set(true);
          return EMPTY;
        }),
        finalize(() => {
          if (revision === this.contextRevision) this.changingContext.set(false);
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    });
  }

  login(email: string, password: string) {
    return defer(() => {
      if (this.operation())
        return throwError(() => new Error('Authentication operation in progress.'));
      const revision = this.transition('initializing', 'login');
      const request: Observable<User | null> = this.api.csrf().pipe(
        switchMap(() => this.api.login(email, password)),
        switchMap(() => (revision === this.revision ? this.readSession(revision) : of(null))),
        catchError((error: unknown) => {
          if (revision === this.revision) {
            const kind = apiError(error);
            this.session.set({ kind: kind === 'invalid' ? 'guest' : this.failure(error) });
          }
          return throwError(() => error);
        }),
        finalize(() => {
          if (this.loginRequest === request) this.loginRequest = undefined;
          if (revision === this.revision) this.operation.set(null);
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
      this.loginRequest = request;
      return request;
    });
  }

  logout() {
    return defer(() => {
      if (this.logoutRequest) return this.logoutRequest;
      const login = this.loginRequest;
      const revision = this.transition('initializing', 'logout');
      // Keep cookie mutations ordered even if the initiating view is destroyed.
      const request: Observable<unknown> = concat(
        login
          ? login.pipe(
              ignoreElements(),
              catchError(() => EMPTY),
            )
          : EMPTY,
        defer(() => this.api.csrf().pipe(switchMap(() => this.api.logout()))),
      ).pipe(
        tap(() => this.session.set({ kind: 'guest' })),
        catchError((error: unknown) => {
          this.session.set({ kind: this.failure(error) });
          return throwError(() => error);
        }),
        finalize(() => {
          this.logoutRequest = undefined;
          if (revision === this.revision) this.operation.set(null);
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
      this.logoutRequest = request;
      return request;
    });
  }

  private readSession(revision: number) {
    return this.api.me().pipe(
      map((user) => {
        if (revision !== this.revision) return null;
        if (user.authorization_roles.includes('website_admin')) {
          this.clearContext();
          this.session.set({ kind: 'forbidden' });
          return null;
        }
        const previous = this.user();
        if (
          previous?.id !== user.id ||
          !user.email_verified_at ||
          this.lostOrganizationAccess(previous, user)
        )
          this.clearContext();
        this.session.set({ kind: user.email_verified_at ? 'authenticated' : 'unverified', user });
        return user;
      }),
      catchError((error: unknown) => {
        if (revision === this.revision) {
          this.clearContext();
          this.session.set({ kind: this.failure(error) });
        }
        return of(null);
      }),
    );
  }

  private failure(error: unknown): 'guest' | 'forbidden' | 'unavailable' {
    const kind = apiError(error);
    return kind === 'guest' || kind === 'expired'
      ? 'guest'
      : kind === 'forbidden'
        ? 'forbidden'
        : 'unavailable';
  }

  private lostOrganizationAccess(previous: User, current: User) {
    return (
      previous.marketplace_capabilities?.includes('organization_workspace') &&
      !current.marketplace_capabilities?.includes('organization_workspace')
    );
  }

  private acceptContext(context: OrganizationContext | null, userId: number) {
    const accepted =
      context?.membership.user_id === userId &&
      context.membership.organization_id === context.organization.id &&
      context.membership.membership_status === 'active' &&
      context.organization.status === 'active'
        ? context
        : null;
    this.currentContext.set(accepted);
    return accepted;
  }

  private clearContext() {
    ++this.contextRevision;
    this.currentContext.set(null);
    this.contextIssue.set(false);
    this.changingContext.set(false);
    this.contextRequest = undefined;
  }

  private transition(kind: 'initializing', operation: 'login' | 'logout') {
    this.operation.set(operation);
    this.refreshRequest = undefined;
    this.clearContext();
    this.session.set({ kind });
    return ++this.revision;
  }
}

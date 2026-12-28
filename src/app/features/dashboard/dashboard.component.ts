import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, of, startWith, switchMap, tap } from 'rxjs';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/api/api.service';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { AuthService } from '../../core/auth/auth.service';
import { Locale } from '../../core/locale';

@Component({
  imports: [RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
})
export class DashboardComponent {
  protected readonly locale = inject(Locale);
  protected readonly auth = inject(AuthService);
  protected readonly permissions = inject(AuthPermissions);
  private readonly api = inject(ApiService);
  private readonly destroy = inject(DestroyRef);
  protected readonly page = signal(1);
  protected readonly directoryUnavailable = signal(false);
  protected readonly directoryLoading = signal(false);
  private readonly directoryRefresh = signal(0);
  private readonly directoryQuery = computed(() => ({
    account: this.permissions.has('organization_workspace') ? this.auth.user()?.id : null,
    page: this.page(),
    refresh: this.directoryRefresh(),
  }));
  protected readonly directory = toSignal(
    toObservable(this.directoryQuery).pipe(
      switchMap(({ account, page }) => {
        this.directoryUnavailable.set(false);
        this.directoryLoading.set(Boolean(account));
        return account
          ? this.api.organizations(page).pipe(
              tap(() => this.directoryLoading.set(false)),
              catchError(() => {
                this.directoryUnavailable.set(true);
                this.directoryLoading.set(false);
                return of(null);
              }),
              startWith(null),
            )
          : of(null);
      }),
    ),
    { initialValue: null },
  );
  protected readonly organizations = computed(() => {
    const entries = this.directory()?.data ?? [];
    const current = this.auth.context()?.organization;
    return current && !entries.some((entry) => entry.id === current.id)
      ? [current, ...entries]
      : entries;
  });

  protected readonly membershipRole = computed(() => {
    if (this.permissions.hasOrganizationRole('developer')) return this.locale.t('developerRole');
    if (this.permissions.hasOrganizationRole('company_admin'))
      return this.locale.t('companyAdminRole');
    if (this.permissions.hasOrganizationRole('company_employee'))
      return this.locale.t('employeeRole');
    return this.locale.t('organizationWorkspace');
  });
  constructor() {
    effect(() => {
      if (this.permissions.has('organization_workspace')) untracked(() => this.refreshContext());
    });
  }

  protected refreshContext() {
    this.auth.refreshContext().pipe(takeUntilDestroyed(this.destroy)).subscribe();
  }

  protected reloadDirectory() {
    this.directoryRefresh.update((value) => value + 1);
  }

  protected changePage(delta: number) {
    this.page.update((value) => value + delta);
  }

  protected selectOrganization(value: string) {
    this.auth
      .selectOrganization(value ? Number(value) : null)
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe();
  }
}

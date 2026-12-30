import { HttpErrorResponse } from '@angular/common/http';
import { computed, DestroyRef, Directive, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { Observable, finalize, map } from 'rxjs';
import { apiError } from '../../core/api/api-error';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { AuthService } from '../../core/auth/auth.service';
import { Feedback } from '../../core/feedback/feedback.service';
import { Locale } from '../../core/locale';
import { OwnerApi } from './owner-api';

@Directive()
export abstract class OwnerPage {
  protected readonly api = inject(OwnerApi);
  protected readonly locale = inject(Locale);
  protected readonly auth = inject(AuthService);
  protected readonly route = inject(ActivatedRoute);
  protected readonly destroy = inject(DestroyRef);
  protected readonly error = signal<ReturnType<typeof apiError> | 'uploadUnsupported' | null>(null);
  protected readonly fields = signal<Record<string, string[]>>({});
  protected readonly busy = signal(false);
  private readonly reads = signal(0);
  protected readonly loading = computed(() => this.reads() > 0);
  protected readonly account = this.auth.user()?.id;

  private readonly scopePermissions = inject(AuthPermissions);
  private readonly feedback = inject(Feedback);
  protected readonly organizationScope = this.route.snapshot.data['organization'] === true;
  protected readonly activeScopeId = computed(() => this.auth.context()?.organization.id);
  protected readonly scopeId = this.organizationScope
    ? this.auth.context()?.organization.id
    : undefined;
  protected readonly workspace = this.organizationScope
    ? '/account/organization'
    : '/account/owner';
  protected readonly manager = computed(
    () =>
      !this.organizationScope ||
      this.scopePermissions.hasOrganizationRole('company_admin') ||
      this.scopePermissions.hasOrganizationRole('developer'),
  );

  protected scoped<T extends { organization_id: number | null }>(source: Observable<T>) {
    return source.pipe(
      map((record) => {
        if (this.organizationScope && record.organization_id !== this.scopeId)
          throw new HttpErrorResponse({ status: 404 });
        return record;
      }),
    );
  }

  private scopeActive() {
    return (
      this.auth.marketplaceEligible() &&
      this.account === this.auth.user()?.id &&
      (!this.organizationScope ||
        (this.scopeId !== undefined && this.scopeId === this.activeScopeId()))
    );
  }

  protected watch<T>(request: () => Observable<T>, accept: (result: T) => void) {
    effect((onCleanup) => {
      if (!this.scopeActive()) return;
      const source = request();
      this.reads.update((value) => value + 1);
      const subscription = source
        .pipe(finalize(() => this.reads.update((value) => value - 1)))
        .subscribe({
          next: (result) => {
            if (this.scopeActive()) accept(result);
          },
          error: (err) => {
            if (this.scopeActive()) this.error.set(apiError(err));
          },
        });
      onCleanup(() => subscription.unsubscribe());
    });
  }

  protected mutate<T>(request: Observable<T>, accept: (result: T) => void) {
    if (this.busy() || !this.scopeActive()) return;
    this.busy.set(true);
    this.error.set(null);
    this.fields.set({});
    request
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: (result) => {
          if (this.scopeActive()) accept(result);
        },
        error: (err) => {
          if (!this.scopeActive()) return;
          this.error.set(apiError(err));
          this.feedback.show(apiError(err), 'error');
          if (err instanceof HttpErrorResponse && err.status === 422)
            this.fields.set(err.error?.errors ?? {});
        },
      });
  }

  protected tr(ar: string, en: string) {
    return this.locale.current() === 'ar' ? ar : en;
  }
  protected name(entry: { name_ar: string; name_en: string | null }) {
    return this.locale.current() === 'ar' ? entry.name_ar : entry.name_en || entry.name_ar;
  }
}

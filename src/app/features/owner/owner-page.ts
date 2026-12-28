import { HttpErrorResponse } from '@angular/common/http';
import { computed, DestroyRef, Directive, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { Observable, finalize } from 'rxjs';
import { apiError } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';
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

  protected watch<T>(request: () => Observable<T>, accept: (result: T) => void) {
    effect((onCleanup) => {
      if (!this.auth.marketplaceEligible() || this.account !== this.auth.user()?.id) return;
      const source = request();
      this.reads.update((value) => value + 1);
      const subscription = source
        .pipe(finalize(() => this.reads.update((value) => value - 1)))
        .subscribe({
          next: (result) => {
            if (this.account === this.auth.user()?.id) accept(result);
          },
          error: (err) => this.error.set(apiError(err)),
        });
      onCleanup(() => subscription.unsubscribe());
    });
  }

  protected mutate<T>(request: Observable<T>, accept: (result: T) => void) {
    if (this.busy() || !this.auth.marketplaceEligible() || this.account !== this.auth.user()?.id)
      return;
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
          if (this.account === this.auth.user()?.id) accept(result);
        },
        error: (err) => {
          this.error.set(apiError(err));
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

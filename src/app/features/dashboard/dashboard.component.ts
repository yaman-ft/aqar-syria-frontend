import { Component, DestroyRef, HostListener, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { apiError } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { Locale } from '../../core/locale';
import { ApiFeedbackComponent } from '../../shared/api-feedback.component';

@Component({
  imports: [ApiFeedbackComponent],
  template: `
    <section class="container py-12">
      <h1 class="mb-6 text-3xl font-bold">{{ locale.t('dashboard') }}</h1>
      <div class="card grid gap-4">
        @if (auth.user(); as user) {
          <p dir="auto">{{ user.email }}</p>
          @if (!auth.marketplaceEligible()) {
            <p>{{ locale.t('verify') }}</p>
          }
          @if (auth.context(); as context) {
            <p>
              {{ locale.t('organization') }} ·
              <bdi>{{
                locale.current() === 'ar'
                  ? context.organization.name_ar
                  : context.organization.name_en
              }}</bdi>
            </p>
          }
        }
        @if (error(); as message) {
          <app-api-feedback [message]="message" />
        }
        <div>
          <button class="button" type="button" [disabled]="busy()" (click)="logout()">
            {{ locale.t('logout') }}
          </button>
        </div>
      </div>
    </section>
  `,
})
export class DashboardComponent {
  protected readonly locale = inject(Locale);
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  protected readonly busy = signal(false);
  protected readonly error = signal<ReturnType<typeof apiError> | null>(null);

  @HostListener('window:focus')
  protected refresh() {
    if (this.busy()) return;
    this.auth
      .refresh()
      .pipe(takeUntilDestroyed(this.destroy))
      .subscribe((user) => {
        if (!user && !this.busy())
          void this.router.navigateByUrl('/auth/login', { replaceUrl: true });
      });
  }

  protected logout() {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set(null);
    this.auth
      .logout()
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: () => void this.router.navigateByUrl('/auth/login', { replaceUrl: true }),
        error: (error) => {
          if (apiError(error) === 'guest')
            void this.router.navigateByUrl('/auth/login', { replaceUrl: true });
          else this.error.set(apiError(error));
        },
      });
  }
}

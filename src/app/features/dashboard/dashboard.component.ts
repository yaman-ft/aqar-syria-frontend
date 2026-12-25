import { Component, DestroyRef, HostListener, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { apiError } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { Locale } from '../../core/locale';
import { Feedback } from '../../core/feedback/feedback.service';
import { VerificationPanel } from './verification-panel';

@Component({
  imports: [VerificationPanel, RouterLink],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css',
})
export class DashboardComponent {
  protected readonly locale = inject(Locale);
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroy = inject(DestroyRef);
  protected readonly busy = signal(false);
  private readonly feedback = inject(Feedback);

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
    this.auth
      .logout()
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: () => {
          this.feedback.show('signedOut', 'success');
          void this.router.navigateByUrl('/auth/login', { replaceUrl: true });
        },
        error: (error) => {
          if (apiError(error) === 'guest')
            void this.router.navigateByUrl('/auth/login', { replaceUrl: true });
          else this.feedback.show(apiError(error), 'error');
        },
      });
  }
}

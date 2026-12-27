import { Component, DestroyRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { apiError } from '../../core/api/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { Feedback } from '../../core/feedback/feedback.service';
import { Locale } from '../../core/locale';
import { AccountMarketApi, reportReasons, ReportReason } from './account-market-api';

@Component({
  selector: 'app-report-action',
  imports: [ReactiveFormsModule],
  template: `
    @if (auth.marketplaceEligible()) {
      <button type="button" class="button secondary" (click)="dialog.showModal()">
        {{ locale.t('report') }}
      </button>
      <dialog
        #dialog
        class="card m-auto max-w-[min(30rem,92vw)]"
        [attr.aria-label]="locale.t('report')"
      >
        <form class="grid gap-3" [formGroup]="form" (ngSubmit)="send(dialog)">
          <h2 class="text-xl">{{ locale.t('report') }}</h2>
          <label class="field"
            >{{ locale.t('listingReportReason') }}
            <select formControlName="reason" required>
              <option value="">{{ locale.t('listingReportReason') }}</option>
              @for (reason of reasons; track reason) {
                <option [value]="reason">{{ locale.t(labels[reason]) }}</option>
              }
            </select>
          </label>
          <label class="field"
            >{{ locale.t('listingReportNotes') }}
            <textarea formControlName="description" rows="3" maxlength="2000"></textarea>
          </label>
          @if (error(); as issue) {
            <p role="alert">{{ locale.t(issue) }}</p>
          }
          <div class="flex flex-wrap gap-2">
            <button type="submit" class="button" [disabled]="pending() || form.invalid">
              {{ locale.t(pending() ? 'loading' : 'report') }}
            </button>
            <button type="button" class="button secondary" (click)="dialog.close()">
              {{ locale.t('close') }}
            </button>
          </div>
        </form>
      </dialog>
    }
  `,
  styles: 'dialog::backdrop { background: rgb(15 23 42 / 45%); }',
})
export class ReportAction {
  readonly listingId = input.required<number>();
  protected readonly locale = inject(Locale);
  protected readonly auth = inject(AuthService);
  private readonly api = inject(AccountMarketApi);
  private readonly feedback = inject(Feedback);
  private readonly destroy = inject(DestroyRef);
  protected readonly labels = reportReasons;
  protected readonly reasons = Object.keys(reportReasons) as ReportReason[];
  protected readonly pending = signal(false);
  protected readonly error = signal<ReturnType<typeof apiError> | null>(null);
  protected readonly form = inject(NonNullableFormBuilder).group({
    reason: ['', Validators.required],
    description: ['', Validators.maxLength(2000)],
  });
  protected send(dialog: HTMLDialogElement) {
    const current = this.auth.user()?.id;
    const raw = this.form.getRawValue();
    const reason = this.reasons.find((item) => item === raw.reason);
    if (
      !current ||
      !this.auth.marketplaceEligible() ||
      !reason ||
      this.pending() ||
      this.form.invalid
    )
      return;
    this.error.set(null);
    this.pending.set(true);
    this.api
      .report(this.listingId(), reason, raw.description.trim())
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.pending.set(false)),
      )
      .subscribe({
        next: () => {
          if (current !== this.auth.user()?.id) return;
          this.form.reset();
          dialog.close();
          this.feedback.show('listingReportSent', 'success');
        },
        error: (error) => this.error.set(apiError(error)),
      });
  }
}

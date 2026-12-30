import { Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { apiError } from '../../core/api/api-error';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { AuthService } from '../../core/auth/auth.service';
import { Feedback } from '../../core/feedback/feedback.service';
import { Locale } from '../../core/locale';
import { AccountMarketApi } from './account-market-api';
import { NotificationCount } from './notification-count';

@Component({
  selector: 'app-contact-action',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    @if (permissions.has('contact_requests')) {
      @if (sent()) {
        <p role="status">{{ locale.t('contactSent') }}</p>
        <a class="text-link" routerLink="/account/contact-requests">{{
          locale.t('contactRequests')
        }}</a>
      }
      <button type="button" class="button" [disabled]="sent()" (click)="open(dialog)">
        {{ locale.t('contact') }}
      </button>
      <dialog #dialog class="card contact-dialog" aria-labelledby="contact-title">
        <form class="grid gap-3" [formGroup]="form" (ngSubmit)="send(dialog)">
          <h2 id="contact-title">{{ locale.t('contact') }}</h2>
          <p class="font-bold" dir="auto">{{ title() }}</p>
          <p class="muted">{{ locale.t('email') }}</p>
          <label class="field"
            >{{ locale.t('contactMessage')
            }}<textarea
              formControlName="message"
              minlength="5"
              maxlength="1000"
              rows="4"
              required
            ></textarea>
            @if (form.controls.message.touched && form.controls.message.invalid) {
              <span role="alert" class="text-[var(--danger)]">{{ locale.t('invalid') }}</span>
            }
          </label>
          <label class="flex items-start gap-2"
            ><input type="checkbox" formControlName="share" />{{ locale.t('contactShare') }}</label
          >
          @if (message(); as issue) {
            <p role="alert" class="text-[var(--danger)]">{{ locale.t(issue) }}</p>
          }
          @if (checkHistory()) {
            <p>{{ locale.t('contactRecovery') }}</p>
            <a class="text-link" routerLink="/account/contact-requests" (click)="dialog.close()">{{
              locale.t('contactRequests')
            }}</a>
          }
          <div class="flex flex-wrap gap-2">
            <button
              type="submit"
              class="button"
              [disabled]="pending() || form.invalid || checkHistory()"
            >
              {{ locale.t(pending() ? 'loading' : 'contact') }}
            </button>
            <button type="button" class="button secondary" (click)="dialog.close()">
              {{ locale.t('close') }}
            </button>
          </div>
        </form>
      </dialog>
    } @else if (auth.state().kind === 'guest') {
      <a
        routerLink="/auth/login"
        [queryParams]="{ returnUrl: router.url }"
        class="button secondary"
        >{{ locale.t('login') }}</a
      >
    }
  `,
  styles: `
    .contact-dialog {
      margin: auto;
      inline-size: min(460px, calc(100% - 2rem));
    }
    .contact-dialog::backdrop {
      background: rgb(15 23 42 / 45%);
    }
  `,
})
export class ContactAction {
  readonly listingId = input.required<number>();
  readonly title = input.required<string>();
  protected readonly permissions = inject(AuthPermissions);
  protected readonly auth = inject(AuthService);
  protected readonly locale = inject(Locale);
  protected readonly router = inject(Router);
  private readonly api = inject(AccountMarketApi);
  private readonly feedback = inject(Feedback);
  private readonly notifications = inject(NotificationCount);
  private readonly destroy = inject(DestroyRef);
  private readonly sentRequest = signal<{ account: number; listing: number } | null>(null);
  protected readonly sent = computed(() => {
    const sent = this.sentRequest();
    return !!sent && sent.account === this.auth.user()?.id && sent.listing === this.listingId();
  });
  protected readonly pending = signal(false);
  protected readonly message = signal<Parameters<Locale['t']>[0] | null>(null);
  protected readonly checkHistory = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    message: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(1000)]],
    share: [false, Validators.requiredTrue],
  });

  protected open(dialog: HTMLDialogElement) {
    dialog.showModal();
  }

  protected send(dialog: HTMLDialogElement) {
    if (
      this.pending() ||
      this.sent() ||
      this.checkHistory() ||
      !this.permissions.has('contact_requests') ||
      this.form.invalid
    )
      return;
    const message = this.form.controls.message.value.trim();
    if (message.length < 5) {
      this.feedback.show('invalid', 'error');
      return;
    }
    this.pending.set(true);
    this.message.set(null);
    const account = this.auth.user()?.id;
    const listing = this.listingId();
    this.api
      .contact(listing, message)
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.pending.set(false)),
      )
      .subscribe({
        next: () => {
          if (account !== this.auth.user()?.id || listing !== this.listingId()) return;
          if (account !== undefined) this.sentRequest.set({ account, listing });
          dialog.close();
          this.form.reset();
          this.feedback.show('contactSent', 'success');
          this.notifications.refreshContactRequests();
        },
        error: (error) => {
          if (account !== this.auth.user()?.id || listing !== this.listingId()) return;
          const issue = apiError(error);
          this.message.set(issue === 'conflict' ? 'contactDuplicate' : issue);
          if (
            issue === 'network' ||
            issue === 'serverError' ||
            issue === 'unavailable' ||
            issue === 'conflict'
          )
            this.checkHistory.set(true);
        },
      });
  }
}

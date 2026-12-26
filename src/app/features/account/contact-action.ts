import { Component, DestroyRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { apiError } from '../../core/api/api-error';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { AuthService } from '../../core/auth/auth.service';
import { Feedback } from '../../core/feedback/feedback.service';
import { Locale } from '../../core/locale';
import { AccountMarketApi } from './account-market-api';

@Component({
  selector: 'app-contact-action',
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    @if (permissions.has('contact_requests')) {
      <button type="button" class="button" (click)="dialog.showModal()">
        {{ locale.t('contact') }}
      </button>
      <dialog #dialog class="card contact-dialog" aria-labelledby="contact-title">
        <form class="grid gap-3" [formGroup]="form" (ngSubmit)="send(dialog)">
          <h2 id="contact-title">{{ locale.t('contact') }}</h2>
          <label class="field"
            >{{ locale.t('contactMessage')
            }}<textarea
              formControlName="message"
              minlength="5"
              maxlength="1000"
              rows="4"
              required
            ></textarea>
          </label>
          <label class="flex items-start gap-2"
            ><input type="checkbox" formControlName="share" />{{ locale.t('contactShare') }}</label
          >
          <div class="flex flex-wrap gap-2">
            <button type="submit" class="button" [disabled]="pending() || form.invalid">
              {{ locale.t('contact') }}
            </button>
            <button type="button" class="button secondary" (click)="dialog.close()">
              {{ locale.t('close') }}
            </button>
          </div>
        </form>
      </dialog>
    } @else if (auth.state().kind === 'guest') {
      <a routerLink="/auth/login" class="button secondary">{{ locale.t('login') }}</a>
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
  protected readonly permissions = inject(AuthPermissions);
  protected readonly auth = inject(AuthService);
  protected readonly locale = inject(Locale);
  private readonly api = inject(AccountMarketApi);
  private readonly feedback = inject(Feedback);
  private readonly destroy = inject(DestroyRef);
  protected readonly pending = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    message: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(1000)]],
    share: [false, Validators.requiredTrue],
  });

  protected send(dialog: HTMLDialogElement) {
    if (this.pending() || !this.permissions.has('contact_requests') || this.form.invalid) return;
    const message = this.form.controls.message.value.trim();
    if (message.length < 5) {
      this.feedback.show('invalid', 'error');
      return;
    }
    this.pending.set(true);
    this.api
      .contact(this.listingId(), message)
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.pending.set(false)),
      )
      .subscribe({
        next: () => {
          dialog.close();
          this.form.reset();
          this.feedback.show('contactSent', 'success');
        },
        error: (error) => this.feedback.show(apiError(error), 'error'),
      });
  }
}

import { Component, effect, inject, input, output } from '@angular/core';
import { Feedback } from '../core/feedback/feedback.service';
import type { apiError } from '../core/api/api-error';
import { Locale } from '../core/locale';

@Component({
  selector: 'app-request-feedback',
  template: `
    <p>{{ locale.t(message()) }}</p>
    @if (canRetry()) {
      <button class="button secondary mt-3" type="button" (click)="retry.emit()">
        {{ locale.t('retry') }}
      </button>
    }
  `,
})
export class RequestFeedback {
  protected readonly locale = inject(Locale);
  readonly message = input.required<ReturnType<typeof apiError>>();
  readonly canRetry = input(false);
  readonly retry = output<void>();

  constructor() {
    const feedback = inject(Feedback);
    effect(() => feedback.show(this.message(), 'error'));
  }
}

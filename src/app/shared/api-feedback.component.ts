import { Component, inject, input } from '@angular/core';
import { apiError } from '../core/api/api-error';
import { Locale } from '../core/locale';

@Component({
  selector: 'app-api-feedback',
  template: `<p role="alert">{{ locale.t(message()) }}</p>`,
})
export class ApiFeedbackComponent {
  readonly message = input.required<ReturnType<typeof apiError>>();
  protected readonly locale = inject(Locale);
}

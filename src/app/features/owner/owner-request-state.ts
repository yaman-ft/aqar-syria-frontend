import { KeyValuePipe } from '@angular/common';
import { Component, inject, input } from '@angular/core';
import { apiError } from '../../core/api/api-error';
import { Locale } from '../../core/locale';

@Component({
  selector: 'app-owner-request-state',
  imports: [KeyValuePipe],
  styles: ['p[role=alert] { color: var(--danger); overflow-wrap: anywhere; }'],
  template: `
    @if (loading()) {
      <p role="status">{{ locale.current() === 'ar' ? 'جارٍ التحميل…' : 'Loading…' }}</p>
    }
    @if (error(); as problem) {
      <p role="alert">{{ locale.t(problem) }}</p>
    }
    @for (field of fields() | keyvalue; track field.key) {
      <p role="alert">
        <bdi>{{ field.key }}</bdi> · {{ field.value.join(' ') }}
      </p>
    }
  `,
})
export class OwnerRequestState {
  protected readonly locale = inject(Locale);
  readonly loading = input.required<boolean>();
  readonly error = input.required<ReturnType<typeof apiError> | 'uploadUnsupported' | null>();
  readonly fields = input.required<Record<string, string[]>>();
}

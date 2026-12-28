import { Component, ElementRef, inject, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Locale } from '../core/locale';

@Component({
  selector: 'app-password-field',
  imports: [ReactiveFormsModule],
  template: `
    <input
      #field
      [id]="fieldId()"
      [formControl]="control()"
      [type]="visible() ? 'text' : 'password'"
      [autocomplete]="autocomplete()"
      dir="ltr"
      required
      [attr.aria-invalid]="invalid()"
      [attr.aria-describedby]="description()"
    />
    <button
      class="toggle"
      type="button"
      [disabled]="control().disabled"
      [attr.aria-pressed]="visible()"
      [attr.aria-label]="locale.t(visible() ? 'hidePassword' : 'showPassword')"
      (pointerdown)="preservePointerFocus($event, field)"
      (click)="toggle(field)"
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.75"
        aria-hidden="true"
      >
        <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z" />
        <circle cx="12" cy="12" r="3" />
        @if (visible()) {
          <path d="m3 3 18 18" />
        }
      </svg>
    </button>
  `,
  styles: `
    :host {
      position: relative;
      display: block;
      min-inline-size: 0;
    }
    input {
      box-sizing: border-box;
      inline-size: 100%;
      min-block-size: var(--control-height);
      border: 1px solid var(--border);
      border-radius: var(--control-radius);
      padding: 0.65rem 0.75rem;
      background: var(--surface);
    }
    :host-context([dir='ltr']) input {
      padding-right: 3rem;
    }
    :host-context([dir='rtl']) input {
      padding-left: 3rem;
    }
    input[aria-invalid='true'] {
      border-color: var(--danger);
    }
    .toggle {
      position: absolute;
      inset-inline-end: 0.15rem;
      inset-block-start: 50%;
      transform: translateY(-50%);
      inline-size: 2.65rem;
      block-size: 2.65rem;
      display: grid;
      place-items: center;
      color: var(--primary);
    }
    svg {
      inline-size: 1.25rem;
    }
  `,
})
export class PasswordField {
  readonly fieldId = input.required<string>();
  readonly control = input.required<FormControl<string>>();
  readonly autocomplete = input<'current-password' | 'new-password'>('new-password');
  readonly invalid = input(false);
  readonly description = input<string | null>(null);
  protected readonly visible = signal(false);
  protected readonly locale = inject(Locale);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected preservePointerFocus(event: PointerEvent, field: HTMLInputElement) {
    if (this.host.nativeElement.ownerDocument.activeElement === field) event.preventDefault();
  }
  protected toggle(field: HTMLInputElement) {
    const start = field.selectionStart;
    const end = field.selectionEnd;
    const direction = field.selectionDirection;
    this.visible.update((value) => !value);
    field.type = this.visible() ? 'text' : 'password';
    if (start !== null && end !== null) field.setSelectionRange(start, end, direction ?? 'none');
  }
}

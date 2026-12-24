import { Component, inject } from '@angular/core';
import { Locale } from '../core/locale';

@Component({
  selector: 'app-loading-indicator',
  template: `
    <span role="status" class="loading">
      <span class="dots" aria-hidden="true"><i></i><i></i><i></i></span>
      {{ locale.t('loading') }}
    </span>
  `,
  styles: `
    :host {
      display: block;
    }
    .loading {
      display: inline-flex;
      align-items: center;
      gap: 0.55rem;
      color: var(--secondary-text);
    }
    .dots {
      display: inline-flex;
      gap: 4px;
    }
    .dots i {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--primary);
      animation: pulse 900ms ease-in-out infinite alternate;
    }
    .dots i:nth-child(2) {
      animation-delay: 150ms;
    }
    .dots i:nth-child(3) {
      animation-delay: 300ms;
    }
    @keyframes pulse {
      from {
        opacity: 0.4;
        transform: scale(0.7);
      }
      to {
        opacity: 1;
        transform: scale(1.13);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .dots i {
        animation: none;
      }
    }
  `,
})
export class LoadingIndicator {
  protected readonly locale = inject(Locale);
}

import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Locale } from '../../core/locale';

@Component({
  selector: 'app-platform-features',
  imports: [RouterLink],
  template: `
    <ul class="market-container">
      @for (feature of features; track feature.title) {
        <li>
          <i class="pi" [class]="feature.icon" aria-hidden="true"></i>
          <div>
            @if (feature.link) {
              <a [routerLink]="feature.link">{{ locale.t(feature.title) }}</a>
            } @else {
              <strong>{{ locale.t(feature.title) }}</strong>
            }
            <p>{{ locale.t(feature.text) }}</p>
            @if (feature.deferred) {
              <small>{{ locale.t('comingSoon') }}</small>
            }
          </div>
        </li>
      }
    </ul>
  `,
  styles: `
    :host {
      display: block;
      background: var(--light-teal);
      border-block-end: 1px solid var(--border);
    }
    ul {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      padding-block: 0.8rem;
    }
    li {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.5rem clamp(0.55rem, 2vw, 1.5rem);
    }
    li + li {
      border-inline-start: 1px solid var(--border);
    }
    i {
      color: var(--primary);
      font-size: clamp(1.3rem, 2.7vw, 2.1rem);
    }
    a {
      color: var(--primary-hover);
      font-weight: 800;
      text-decoration: underline;
    }
    p,
    small {
      font-size: 0.82rem;
      color: var(--secondary-text);
    }
    small {
      color: var(--primary-hover);
      font-weight: 700;
    }
    @media (max-width: 720px) {
      ul {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      li:nth-child(3) {
        border-inline-start: 0;
      }
      li:nth-child(n + 3) {
        border-block-start: 1px solid var(--border);
      }
    }
  `,
})
export class PlatformFeatures {
  protected readonly locale = inject(Locale);
  protected readonly features = [
    {
      title: 'virtualTours',
      text: 'virtualToursText',
      icon: 'pi-compass',
      deferred: true,
      link: null,
    },
    { title: 'map', text: 'browseMap', icon: 'pi-map-marker', deferred: false, link: '/map' },
    { title: 'valuation', text: 'valuationText', icon: 'pi-chart-bar', deferred: true, link: null },
    {
      title: 'verifiedProperties',
      text: 'verifiedPropertiesText',
      icon: 'pi-shield',
      deferred: false,
      link: null,
    },
  ] as const;
}

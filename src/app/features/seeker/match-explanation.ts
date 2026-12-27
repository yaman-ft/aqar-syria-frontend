import { Component, inject, input } from '@angular/core';
import { Locale } from '../../core/locale';
import { importanceLabels } from './preference-fields';
import { Recommendation } from './seeker-api';

@Component({
  selector: 'app-match-explanation',
  template: `
    <button class="button secondary" type="button" (click)="explanation.showModal()">
      {{ locale.t('matchExplanation') }}
    </button>
    <dialog
      #explanation
      class="card m-auto max-w-[min(34rem,92vw)] max-h-[85dvh] overflow-auto"
      [attr.aria-label]="locale.t('matchExplanation')"
    >
      <header class="flex flex-wrap justify-between items-center gap-2">
        <h2 class="text-xl">{{ locale.t('matchExplanation') }}</h2>
        <button type="button" class="button secondary" autofocus (click)="explanation.close()">
          {{ locale.t('close') }}
        </button>
      </header>
      <p class="muted my-3">{{ locale.t('matchMeaning') }}</p>
      <dl>
        @for (group of groups; track group.field) {
          @if (listing()[group.field].length) {
            <dt class="font-bold mt-3">{{ locale.t(group.title) }}</dt>
            <dd>
              <ul>
                @for (criterion of listing()[group.field]; track criterion.key) {
                  <li>
                    {{ labels()[criterion.key] ?? locale.t('unavailableCatalogValue') }} ·
                    {{ locale.t(importance[criterion.importance]) }}
                  </li>
                }
              </ul>
            </dd>
          }
        }
      </dl>
    </dialog>
  `,
  styles: 'dialog::backdrop { background: rgb(15 23 42 / 45%); }',
})
export class MatchExplanation {
  readonly listing = input.required<Recommendation>();
  readonly labels = input.required<Readonly<Record<string, string>>>();
  protected readonly locale = inject(Locale);
  protected readonly importance = importanceLabels;
  protected readonly groups = [
    { title: 'matchMatched', field: 'matched_criteria' },
    { title: 'matchUnmatched', field: 'unmatched_criteria' },
    { title: 'matchUnknown', field: 'unknown_criteria' },
  ] as const;
}

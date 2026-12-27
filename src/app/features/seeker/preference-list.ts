import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize, Observable } from 'rxjs';
import { apiError } from '../../core/api/api-error';
import { Feedback } from '../../core/feedback/feedback.service';
import { Locale } from '../../core/locale';
import { LoadingIndicator } from '../../shared/loading-indicator';
import { RequestFeedback } from '../../shared/request-feedback';
import { PreferenceSummary } from './preference-summary';
import { PreferencesStore } from './preferences-store';
import { Preference, SeekerApi } from './seeker-api';

@Component({
  imports: [RouterLink, PreferenceSummary, LoadingIndicator, RequestFeedback],
  template: `
    <header class="section-heading mb-5">
      <h1 class="text-3xl">{{ locale.t('propertyPreferences') }}</h1>
      <a routerLink="new" class="button">{{ locale.t('preferenceCreate') }}</a>
    </header>
    @let result = store.state();
    @if (result?.kind === 'error') {
      <app-request-feedback [message]="result.error" [canRetry]="true" (retry)="store.reload()" />
    } @else if (result?.kind === 'ready') {
      <ul class="grid gap-3">
        @for (entry of result.value; track entry.id) {
          <li class="card grid gap-3">
            <div class="flex flex-wrap items-center gap-3">
              <h2 class="text-xl wrap-anywhere">
                <bdi>{{ entry.name }}</bdi>
              </h2>
              <span class="muted">{{
                locale.t(entry.is_active ? 'preferenceActive' : 'preferenceInactive')
              }}</span>
              @if (entry.is_default) {
                <span class="rounded-md bg-[var(--mist)] px-2 py-1 text-[var(--primary-hover)]">{{
                  locale.t('preferenceDefault')
                }}</span>
              }
            </div>
            <app-preference-summary [preference]="entry" />
            <div class="flex flex-wrap gap-2">
              <a class="button secondary" [routerLink]="[entry.id, 'edit']">{{
                locale.t('preferenceEdit')
              }}</a>
              @if (entry.is_active) {
                <a
                  class="button secondary"
                  routerLink="../recommendations"
                  [queryParams]="{ preference: entry.id }"
                  >{{ locale.t('recommendations') }}</a
                >
                @if (!entry.is_default) {
                  <button
                    type="button"
                    class="button secondary"
                    [disabled]="pending()"
                    (click)="makeDefault(entry.id)"
                  >
                    {{ locale.t('makeDefault') }}
                  </button>
                }
              }
              <button
                type="button"
                class="button secondary"
                [disabled]="pending()"
                (click)="changeActive(entry)"
              >
                {{ locale.t(entry.is_active ? 'deactivatePreference' : 'activatePreference') }}
              </button>
              <button
                type="button"
                class="button secondary"
                [disabled]="pending()"
                (click)="confirmDelete(entry.id, confirmation)"
              >
                {{ locale.t('deletePreference') }}
              </button>
            </div>
          </li>
        } @empty {
          <li class="card">{{ locale.t('noPreferences') }}</li>
        }
      </ul>
    } @else {
      <app-loading-indicator />
    }
    <dialog
      #confirmation
      class="card m-auto max-w-[90vw]"
      aria-labelledby="preference-delete-title"
    >
      <h2 id="preference-delete-title" class="text-lg mb-4">
        {{ locale.t('confirmPreferenceDelete') }}
      </h2>
      <div class="flex flex-wrap gap-2">
        <button type="button" autofocus class="button secondary" (click)="confirmation.close()">
          {{ locale.t('close') }}
        </button>
        <button type="button" class="button" (click)="remove(confirmation)">
          {{ locale.t('deletePreference') }}
        </button>
      </div>
    </dialog>
  `,
  styles: 'dialog::backdrop { background: rgb(15 23 42 / 45%); }',
})
export class PreferenceList {
  protected readonly locale = inject(Locale);
  protected readonly store = inject(PreferencesStore);
  private readonly api = inject(SeekerApi);
  private readonly feedback = inject(Feedback);
  private readonly destroy = inject(DestroyRef);
  protected readonly pending = signal(false);
  private deleting: number | null = null;
  protected confirmDelete(id: number, confirmation: HTMLDialogElement) {
    this.deleting = id;
    confirmation.showModal();
  }
  protected remove(confirmation: HTMLDialogElement) {
    confirmation.close();
    if (this.deleting !== null) this.mutate(this.api.remove(this.deleting));
    this.deleting = null;
  }
  protected makeDefault(id: number) {
    this.mutate(this.api.setDefault(id));
  }
  protected changeActive(entry: Preference) {
    this.mutate(this.api.save({ is_active: !entry.is_active }, entry.id));
  }
  private mutate(request: Observable<unknown>) {
    const account = this.store.account();
    if (account === null || this.pending()) return;
    this.pending.set(true);
    request
      .pipe(
        takeUntilDestroyed(this.destroy),
        finalize(() => this.pending.set(false)),
      )
      .subscribe({
        next: () => {
          if (this.store.account() !== account) return;
          this.store.reload();
          this.feedback.show('preferenceSaved', 'success');
        },
        error: (error) => this.feedback.show(apiError(error), 'error'),
      });
  }
}

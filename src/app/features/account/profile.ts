import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize, of, switchMap } from 'rxjs';
import { apiError } from '../../core/api/api-error';
import { ApiService } from '../../core/api/api.service';
import { ProfileUpdate, User, UserProfile } from '../../core/api/models';
import { AuthService } from '../../core/auth/auth.service';
import { Feedback } from '../../core/feedback/feedback.service';
import { Locale } from '../../core/locale';
import { LoadingIndicator } from '../../shared/loading-indicator';
import { MarketApi } from '../public/market-api';
import { catalogName } from '../public/market.models';
import { readState } from '../public/read-state';

@Component({
  imports: [ReactiveFormsModule, LoadingIndicator],
  templateUrl: './profile.html',
  styleUrl: './profile.css',
  host: {
    '(window:beforeunload)': 'beforeUnload($event)',
    '(window:aqar:before-language-reload)': 'beforeLanguageReload($event)',
  },
})
export class Profile {
  protected readonly locale = inject(Locale);
  protected readonly auth = inject(AuthService);
  private readonly feedback = inject(Feedback);
  private readonly api = inject(ApiService);
  private readonly market = inject(MarketApi);
  private readonly destroy = inject(DestroyRef);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly pending = signal(false);
  protected readonly errors = signal<Partial<Record<keyof ProfileUpdate, string>>>({});
  protected readonly countries = toSignal(readState(this.market.countries), { requireSync: true });
  protected readonly currencies = toSignal(readState(this.market.currencies), {
    requireSync: true,
  });
  protected readonly name = catalogName;
  protected readonly page = signal(1);
  protected readonly methods = ['email', 'phone', 'whatsapp'] as const;
  protected readonly names = ['first_name', 'last_name'] as const;
  protected readonly form = this.fb.group({
    first_name: [
      '',
      [Validators.required, Validators.maxLength(100), Validators.pattern(/^[^\0]*\S[^\0]*$/s)],
    ],
    last_name: [
      '',
      [Validators.required, Validators.maxLength(100), Validators.pattern(/^[^\0]*\S[^\0]*$/s)],
    ],
    country_id: '',
    residence_location_id: '',
    preferred_currency_id: '',
    preferred_language: this.fb.control<UserProfile['preferred_language']>('ar'),
    preferred_contact_method: this.fb.control<
      NonNullable<UserProfile['preferred_contact_method']> | ''
    >(''),
    whatsapp_number: ['', Validators.pattern(/^\+?[0-9 ()-]{5,32}$/)],
  });
  private readonly country = toSignal(this.form.controls.country_id.valueChanges, {
    initialValue: '',
  });
  private readonly locationQuery = computed(() => ({ page: this.page(), country: this.country() }));
  protected readonly locations = toSignal(
    toObservable(this.locationQuery).pipe(
      switchMap(({ page, country }) => readState(this.market.locationPage(page, country))),
    ),
  );
  private loadedUser: number | undefined;

  constructor() {
    effect(() => {
      const user = this.auth.user();
      if (user && this.loadedUser !== user.id) untracked(() => this.reset(user));
    });
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroy)).subscribe(() => {
      if (Object.keys(this.errors()).length) this.errors.set({});
    });
  }

  protected countryChanged() {
    this.page.set(1);
    this.form.controls.residence_location_id.setValue('');
    this.form.controls.residence_location_id.markAsDirty();
  }

  protected save() {
    const user = this.auth.user();
    if (!user || !this.auth.marketplaceEligible() || this.pending() || !this.form.dirty) return;
    if (Object.values(this.form.controls).some((control) => control.dirty && control.invalid)) {
      this.form.markAllAsTouched();
      this.feedback.show('invalid', 'error');
      return;
    }
    const raw = this.form.getRawValue();
    const updates: ProfileUpdate = {
      ...raw,
      first_name: raw.first_name.trim(),
      last_name: raw.last_name.trim(),
      country_id: raw.country_id ? Number(raw.country_id) : null,
      residence_location_id: raw.residence_location_id || null,
      preferred_currency_id: raw.preferred_currency_id ? Number(raw.preferred_currency_id) : null,
      preferred_language: raw.preferred_language ?? 'ar',
      preferred_contact_method: raw.preferred_contact_method || null,
      whatsapp_number: raw.whatsapp_number.trim() || null,
    };
    for (const key of Object.keys(updates) as (keyof ProfileUpdate)[])
      if (!this.form.controls[key].dirty) delete updates[key];

    this.pending.set(true);
    this.errors.set({});
    this.api
      .csrf()
      .pipe(
        switchMap(() =>
          this.auth.user()?.id === user.id ? this.api.updateProfile(updates) : of(null),
        ),
        takeUntilDestroyed(this.destroy),
        finalize(() => this.pending.set(false)),
      )
      .subscribe({
        next: (response) => {
          if (response && this.auth.acceptProfile(response.data)) {
            this.reset(response.data);
            this.feedback.show('profileSaved', 'success');
          }
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 422) {
            const errors: Partial<Record<keyof ProfileUpdate, string>> = {};
            for (const key of Object.keys(this.form.controls) as (keyof ProfileUpdate)[]) {
              const message = error.error?.errors?.[key]?.[0];
              if (typeof message === 'string') errors[key] = message;
            }
            this.errors.set(errors);
          }
          this.feedback.show(apiError(error), 'error');
        },
      });
  }

  mayLeave() {
    return !this.auth.user() || !this.form.dirty || window.confirm(this.locale.t('unsavedProfile'));
  }

  protected beforeLanguageReload(event: Event) {
    if (!this.mayLeave()) event.preventDefault();
    else this.languageReloadConfirmed = true;
  }

  private languageReloadConfirmed = false;

  protected beforeUnload(event: BeforeUnloadEvent) {
    if (this.languageReloadConfirmed) return;
    if (this.auth.user() && this.form.dirty) event.preventDefault();
  }

  private reset(user: User) {
    const profile = user.profile;
    this.loadedUser = user.id;
    this.form.reset({
      first_name: user.first_name ?? '',
      last_name: user.last_name ?? '',
      country_id: profile?.country_id == null ? '' : String(profile.country_id),
      residence_location_id: profile?.residence_location_id ?? '',
      preferred_currency_id:
        profile?.preferred_currency_id == null ? '' : String(profile.preferred_currency_id),
      preferred_language: profile?.preferred_language ?? 'ar',
      preferred_contact_method: profile?.preferred_contact_method ?? '',
      whatsapp_number: profile?.whatsapp_number ?? '',
    });
  }
}

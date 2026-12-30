import { Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { map, of, switchMap } from 'rxjs';
import { Location } from '../owner/owner-api';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { OwnerEditor } from '../owner/owner-editor';
import { OwnerRequestState } from '../owner/owner-request-state';
import { OrganizationApi, OrganizationProfile as Profile } from './organization-api';

@Component({
  imports: [ReactiveFormsModule, RouterLink, OwnerRequestState],
  template: `
    <h1 class="text-3xl mb-4">{{ tr('ملف المؤسسة', 'Organization profile') }}</h1>
    <a class="text-link" routerLink="/account/organization">{{
      locale.t('organizationWorkspace')
    }}</a>
    <app-owner-request-state [loading]="loading()" [error]="error()" [fields]="fields()" />
    @if (profile(); as entry) {
      <section class="card grid gap-2 mt-4">
        <h2>{{ name(entry) }}</h2>
        <p>
          {{
            entry.organization_type === 'developer'
              ? tr('مطوّر عقاري', 'Real estate developer')
              : tr('شركة عقارية', 'Real estate agency')
          }}
        </p>
        <p>{{ locale.t(labels[entry.verification_status]) }}</p>
      </section>
      @if (editable()) {
        <form class="card grid gap-3 mt-4" [formGroup]="form" (ngSubmit)="save(entry.id)">
          <label class="field"
            >{{ tr('الاسم بالعربية', 'Arabic name')
            }}<input formControlName="name_ar" required maxlength="150"
          /></label>
          <label class="field"
            >{{ tr('الاسم بالإنجليزية', 'English name')
            }}<input formControlName="name_en" required maxlength="150"
          /></label>
          <label class="field"
            >{{ tr('الوصف', 'Description')
            }}<textarea formControlName="description" maxlength="5000"></textarea>
          </label>
          <label class="field"
            >{{ locale.t('email') }}<input type="email" formControlName="email" maxlength="255"
          /></label>
          <label class="field"
            >{{ tr('هاتف المؤسسة', 'Organization phone')
            }}<input type="tel" formControlName="phone" maxlength="32"
          /></label>
          <label class="field">
            {{ tr('واتساب المكتب', 'Office WhatsApp') }}
            <input type="tel" formControlName="whatsapp" maxlength="32" />
          </label>
          <label class="field">
            {{ tr('عنوان المكتب', 'Office address') }}
            <input formControlName="address" maxlength="500" />
          </label>
          <label class="field">
            {{ tr('المحافظة', 'Governorate') }}
            <select #region [value]="governorate()" (change)="chooseGovernorate(region.value)">
              <option value="">{{ tr('اختر المحافظة', 'Select a governorate') }}</option>
              @for (entry of governorates(); track entry.id) {
                <option [value]="entry.id">{{ name(entry) }}</option>
              }
            </select>
          </label>
          @if (governorate()) {
            <label class="field">
              {{ tr('المدينة أو المنطقة', 'City or area') }}
              <select formControlName="location_id">
                <option [value]="governorate()">{{ tr('المحافظة', 'Governorate') }}</option>
                @for (entry of cities(); track entry.id) {
                  <option [value]="entry.id">{{ name(entry) }}</option>
                }
              </select>
            </label>
          } @else if (form.controls.location_id.value) {
            <p class="muted">
              {{
                tr(
                  'الموقع الحالي محفوظ. اختر محافظة لتعديله.',
                  'The current location is saved. Select a governorate to change it.'
                )
              }}
            </p>
          }
          <label class="field"
            >{{ tr('الموقع الإلكتروني', 'Website')
            }}<input type="url" formControlName="website_url" maxlength="2048"
          /></label>
          <button
            type="submit"
            class="button justify-self-start"
            [disabled]="busy() || form.invalid || !form.dirty"
          >
            {{ tr('حفظ التغييرات', 'Save changes') }}
          </button>
          @if (saved()) {
            <p role="status">{{ tr('حُفظت إعدادات المكتب.', 'Office settings saved.') }}</p>
          }
        </form>
        @if (entry.license_number || entry.registration_number) {
          <section class="card grid gap-2 mt-4">
            <h2>{{ tr('بيانات التسجيل الخاصة', 'Private registration information') }}</h2>
            @if (entry.registration_number) {
              <p>
                {{ tr('رقم التسجيل', 'Registration number') }}
                <bdi>{{ entry.registration_number }}</bdi>
              </p>
            }
            @if (entry.license_number) {
              <p>
                {{ tr('رقم الترخيص', 'License number') }} <bdi>{{ entry.license_number }}</bdi>
              </p>
            }
          </section>
        }
      }
    }
  `,
})
export class OrganizationProfile extends OwnerEditor {
  private readonly organizations = inject(OrganizationApi);
  private readonly permissions = inject(AuthPermissions);
  private readonly organization = computed(() => this.auth.context()?.organization.id ?? null);
  private readonly current = signal<Profile | null>(null);
  protected readonly profile = computed(() => {
    const current = this.current();
    return current?.id === this.organization() ? current : null;
  });
  protected readonly editable = computed(
    () =>
      this.permissions.hasOrganizationRole('company_admin') && this.profile()?.email !== undefined,
  );
  protected readonly labels = {
    unverified: 'identityUnverified',
    pending_review: 'identityPending',
    verified: 'identityVerified',
    rejected: 'identityRejected',
  } as const;
  protected readonly governorate = signal('');
  protected readonly governorates = signal<Location[]>([]);
  protected readonly cities = signal<Location[]>([]);
  protected readonly saved = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    name_ar: ['', [Validators.required, Validators.maxLength(150)]],
    name_en: ['', [Validators.required, Validators.maxLength(150)]],
    email: ['', [Validators.email, Validators.maxLength(255)]],
    phone: ['', Validators.maxLength(32)],
    description: ['', Validators.maxLength(5000)],
    address: ['', Validators.maxLength(500)],
    whatsapp: ['', Validators.maxLength(32)],
    location_id: '',

    website_url: ['', [Validators.pattern(/^https:\/\//), Validators.maxLength(2048)]],
  });

  constructor() {
    super();
    this.watch(
      () =>
        this.api.references('countries').pipe(
          switchMap((countries) => {
            const country = countries.find((value) => value.code === 'SY');
            return country
              ? this.api
                  .locations({ country_id: country.id, type: 'governorate', per_page: 100 })
                  .pipe(map((page) => page.data))
              : of([]);
          }),
        ),
      (entries) => this.governorates.set(entries),
    );
    this.watch(
      () => {
        const parent = this.governorate();
        this.cities.set([]);
        return parent
          ? this.api
              .locations({ parent_id: parent, type: 'city', per_page: 100 })
              .pipe(map((page) => page.data))
          : of([]);
      },
      (entries) => this.cities.set(entries),
    );

    this.watch(
      () => {
        const id = this.organization();
        this.current.set(null);
        this.form.reset();
        this.error.set(null);
        return id === null ? of(null) : this.organizations.profile(id);
      },
      (result) => {
        if (result?.data.id === this.organization()) this.load(result.data);
      },
    );
  }

  protected chooseGovernorate(id: string) {
    this.governorate.set(id);
    this.form.controls.location_id.setValue(id);
    this.form.controls.location_id.markAsDirty();
  }

  protected dirty() {
    return this.form.dirty;
  }

  protected save(id: number) {
    if (!this.editable() || id !== this.organization() || this.form.invalid) return;
    const value = this.form.getRawValue();
    if (!value.name_ar.trim() || !value.name_en.trim()) {
      this.error.set('invalid');
      return;
    }
    this.saved.set(false);
    this.mutate(
      this.organizations.updateProfile(id, {
        name_ar: value.name_ar.trim(),
        name_en: value.name_en.trim(),
        email: value.email.trim() || null,
        phone: value.phone.trim() || null,
        website_url: value.website_url.trim() || null,
        description: value.description.trim() || null,
        address: value.address.trim() || null,
        whatsapp: value.whatsapp.trim() || null,
        location_id: value.location_id || null,
      }),
      (result) => {
        if (id === this.organization()) {
          this.load(result.data);
          this.saved.set(true);
        }
      },
    );
  }

  private load(profile: Profile) {
    this.current.set(profile);
    this.form.reset({
      name_ar: profile.name_ar,
      name_en: profile.name_en,
      email: profile.email ?? '',
      phone: profile.phone ?? '',
      website_url: profile.website_url ?? '',
      description: profile.description ?? '',
      address: profile.address ?? '',
      whatsapp: profile.whatsapp ?? '',
      location_id: profile.location_id ?? '',
    });
  }
}

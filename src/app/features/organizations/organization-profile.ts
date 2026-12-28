import { Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { of } from 'rxjs';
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
  protected readonly form = inject(NonNullableFormBuilder).group({
    name_ar: ['', [Validators.required, Validators.maxLength(150)]],
    name_en: ['', [Validators.required, Validators.maxLength(150)]],
    email: ['', [Validators.email, Validators.maxLength(255)]],
    phone: ['', Validators.maxLength(32)],
    description: ['', Validators.maxLength(5000)],
    website_url: ['', [Validators.pattern(/^https:\/\//), Validators.maxLength(2048)]],
  });

  constructor() {
    super();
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
    this.mutate(
      this.organizations.updateProfile(id, {
        name_ar: value.name_ar.trim(),
        name_en: value.name_en.trim(),
        email: value.email.trim() || null,
        phone: value.phone.trim() || null,
        website_url: value.website_url.trim() || null,
        description: value.description.trim() || null,
      }),
      (result) => {
        if (id === this.organization()) this.load(result.data);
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
    });
  }
}

import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { map, of, switchMap } from 'rxjs';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import type { Location } from '../owner/owner-api';
import { OwnerEditor } from '../owner/owner-editor';
import { OwnerRequestState } from '../owner/owner-request-state';
import { OrganizationApi, OrganizationApplication } from './organization-api';

@Component({
  imports: [DatePipe, ReactiveFormsModule, RouterLink, OwnerRequestState],
  template: `
    @if (company) {
      <h1 class="text-3xl mb-4">
        {{ tr('بيانات المكتب العقاري', 'Real estate office information') }}
      </h1>
    } @else {
      <h1 class="text-3xl mb-4">{{ tr('طلبات تسجيل المؤسسات', 'Organization applications') }}</h1>
    }
    <app-owner-request-state [loading]="loading()" [error]="error()" [fields]="fields()" />
    @if (applying) {
      <form class="card grid gap-4" [formGroup]="form" (ngSubmit)="submit()">
        <label class="field"
          >{{ tr('نوع المؤسسة', 'Organization type') }}
          <select formControlName="organization_type">
            <option value="agency">{{ tr('شركة عقارية', 'Real estate agency') }}</option>
            <option value="developer">{{ tr('مطوّر عقاري', 'Real estate developer') }}</option>
          </select>
        </label>
        <label class="field"
          >{{ tr('اسم المؤسسة بالعربية', 'Arabic organization name') }}
          <input formControlName="name_ar" required maxlength="150" />
        </label>
        <label class="field"
          >{{ tr('اسم المؤسسة بالإنجليزية', 'English organization name') }}
          <input formControlName="name_en" required maxlength="150" />
        </label>
        <label class="field"
          >{{ tr('البريد الإلكتروني للمؤسسة', 'Organization email')
          }}<input formControlName="email" type="email" maxlength="255"
        /></label>
        <label class="field"
          >{{ tr('هاتف المؤسسة', 'Organization phone')
          }}<input formControlName="phone" type="tel" maxlength="32"
        /></label>
        <fieldset class="grid gap-3">
          <legend>{{ tr('موقع المكتب', 'Office location') }}</legend>
          <label class="field">
            {{ tr('المحافظة', 'Governorate') }}
            <select #region [value]="governorate()" (change)="chooseGovernorate(region.value)">
              <option value="">{{ tr('اختر المحافظة', 'Select a governorate') }}</option>
              @for (entry of governorates(); track entry.id) {
                <option [value]="entry.id">{{ name(entry) }}</option>
              }
            </select>
          </label>
          @if (areas().length) {
            <label class="field">
              {{ tr('المنطقة أو المدينة', 'Area or city') }}
              <select
                #area
                [value]="form.controls.location_id.value"
                (change)="chooseArea(area.value)"
              >
                <option [value]="governorate()">
                  {{ tr('المحافظة فقط', 'Governorate only') }}
                </option>
                @for (entry of areas(); track entry.id) {
                  <option [value]="entry.id">{{ name(entry) }}</option>
                }
              </select>
            </label>
          }
          <label class="field">
            {{ tr('عنوان المكتب', 'Office address') }}
            <input formControlName="address" maxlength="500" />
          </label>
        </fieldset>
        <label class="field"
          >{{ tr('رقم التسجيل', 'Registration number')
          }}<input formControlName="registration_number" maxlength="100"
        /></label>
        <label class="field"
          >{{ tr('رقم الترخيص', 'License number')
          }}<input formControlName="license_number" maxlength="100"
        /></label>
        <div class="flex flex-wrap gap-3">
          <button class="button" type="submit" [disabled]="busy() || form.invalid || saved()">
            {{ tr('إرسال للمراجعة', 'Submit for review') }}
          </button>
          <a class="button secondary" routerLink="/account/organizations">{{
            tr('طلباتي', 'My applications')
          }}</a>
        </div>
        @if (saved()) {
          <p role="status">
            {{ tr('تم إرسال الطلب للمراجعة.', 'The application was submitted for review.') }}
          </p>
        }
      </form>
    } @else {
      <div class="flex flex-wrap gap-3 mb-4">
        @if (auth.user()?.registration_intent !== 'company' || permissions.canApplyAsCompany()) {
          <a
            class="button"
            [routerLink]="
              auth.user()?.registration_intent === 'company'
                ? '/account/company-onboarding'
                : 'apply'
            "
            >{{ tr('تسجيل مؤسسة', 'Apply for an organization') }}</a
          >
        }
        <button
          type="button"
          class="button secondary"
          [disabled]="loading() || busy()"
          (click)="refreshStatus()"
        >
          {{ tr('تحديث حالة الطلب', 'Refresh application status') }}
        </button>
      </div>
      @if (auth.user(); as applicant) {
        <p class="mb-4">
          {{ tr('مقدم الطلب', 'Applicant') }}
          <bdi>{{ applicant.first_name }} {{ applicant.last_name }}</bdi>
        </p>
      }
      <div class="grid gap-3">
        @for (entry of applications(); track entry.id) {
          <article class="card">
            <h2>{{ name(entry) }}</h2>
            <p>
              {{
                entry.organization_type === 'developer'
                  ? tr('مطوّر عقاري', 'Real estate developer')
                  : tr('شركة عقارية', 'Real estate agency')
              }}
            </p>
            <p>{{ status(entry.status) }}</p>
            <p>
              {{ tr('تاريخ الإرسال', 'Submitted') }}
              <time [attr.datetime]="entry.application_submitted_at">{{
                entry.application_submitted_at | date: 'mediumDate'
              }}</time>
            </p>
            @if (entry.status === 'pending') {
              <p>
                {{
                  tr(
                    'تم إرسال طلب اعتماد المكتب العقاري بنجاح. طلبك الآن قيد المراجعة من إدارة المنصة، وسيتم إشعارك عند اتخاذ القرار.',
                    'Your application is under review. You will be notified when a decision has been made.'
                  )
                }}
              </p>
            }
            @if (entry.rejection_reason) {
              <p dir="auto">{{ entry.rejection_reason }}</p>
            }
            @if (entry.status === 'rejected') {
              <p>
                {{
                  tr(
                    'راجع سبب الرفض قبل تقديم طلب جديد من حسابك الحالي.',
                    'Review the rejection reason before submitting a new application from your existing account.'
                  )
                }}
              </p>
            }
            @if (entry.status === 'active' && permissions.has('organization_workspace')) {
              <a class="text-link" routerLink="/account/organization">{{
                locale.t('organizationWorkspace')
              }}</a>
            }
          </article>
        } @empty {
          @if (!loading() && !error()) {
            <p>{{ tr('لا توجد طلبات.', 'No applications yet.') }}</p>
          }
        }
        <div class="flex gap-2">
          <button
            class="button secondary"
            [disabled]="loading() || page() === 1"
            (click)="paginate(-1)"
          >
            {{ tr('السابق', 'Previous') }}
          </button>
          <button
            class="button secondary"
            [disabled]="loading() || !hasNext()"
            (click)="paginate(1)"
          >
            {{ locale.t('next') }}
          </button>
        </div>
      </div>
    }
  `,
})
export class OrganizationApplications extends OwnerEditor {
  private readonly organizations = inject(OrganizationApi);
  private readonly router = inject(Router);
  protected readonly permissions = inject(AuthPermissions);
  private readonly revision = signal(0);
  protected readonly company = this.route.snapshot.data['company'] === true;
  protected readonly applying = this.route.snapshot.data['apply'] === true;
  protected readonly applications = signal<OrganizationApplication[]>([]);
  protected readonly page = signal(1);
  protected readonly hasNext = signal(false);
  protected readonly saved = signal(false);
  protected readonly governorate = signal('');
  protected readonly governorates = signal<Location[]>([]);
  protected readonly areas = signal<Location[]>([]);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly form = this.fb.group({
    organization_type: this.fb.control<'agency' | 'developer'>('agency'),
    name_ar: ['', [Validators.required, Validators.maxLength(150)]],
    name_en: ['', [Validators.required, Validators.maxLength(150)]],
    email: ['', [Validators.email, Validators.maxLength(255)]],
    phone: ['', Validators.maxLength(32)],
    location_id: '',
    address: ['', Validators.maxLength(500)],
    registration_number: ['', Validators.maxLength(100)],
    license_number: ['', Validators.maxLength(100)],
  });

  constructor() {
    super();
    if (this.applying) {
      this.watch(
        () =>
          this.api.references('countries').pipe(
            switchMap((countries) => {
              const syria = countries.find((country) => country.code === 'SY');
              return syria
                ? this.api
                    .locations({ country_id: syria.id, type: 'governorate', per_page: 100 })
                    .pipe(map((page) => page.data))
                : of([]);
            }),
          ),
        (locations) => this.governorates.set(locations),
      );
      this.watch(
        () => {
          const parent = this.governorate();
          return parent
            ? this.api
                .locations({ parent_id: parent, per_page: 100 })
                .pipe(map((page) => page.data))
            : of([]);
        },
        (locations) => this.areas.set(locations),
      );
    } else {
      this.watch(
        () => {
          this.revision();
          return this.organizations.applications(this.page());
        },
        (result) => {
          this.applications.set(result.data);
          this.hasNext.set(Boolean(result.links.next));
        },
      );
    }
  }

  protected dirty() {
    return this.form.dirty;
  }

  protected submit() {
    if (this.form.invalid || this.saved()) return;
    const value = this.form.getRawValue();
    if (!value.name_ar.trim() || !value.name_en.trim()) {
      this.error.set('invalid');
      return;
    }
    this.mutate(
      this.organizations.apply({
        organization_type: value.organization_type,
        name_ar: value.name_ar.trim(),
        name_en: value.name_en.trim(),
        email: value.email.trim() || null,
        phone: value.phone.trim() || null,
        location_id: value.location_id || null,
        address: value.address.trim() || null,
        registration_number: value.registration_number.trim() || null,
        license_number: value.license_number.trim() || null,
      }),
      () => {
        this.form.markAsPristine();
        this.saved.set(true);
        queueMicrotask(() => {
          if (!this.destroy.destroyed && this.account === this.auth.user()?.id)
            void this.router.navigate(['/account/organizations']);
        });
      },
    );
  }

  protected paginate(delta: number) {
    this.page.update((page) => page + delta);
  }

  protected chooseGovernorate(id: string) {
    this.areas.set([]);
    this.governorate.set(id);
    this.chooseArea(id);
  }

  protected chooseArea(id: string) {
    this.form.controls.location_id.setValue(id);
    this.form.controls.location_id.markAsDirty();
  }

  protected refreshStatus() {
    this.mutate(this.auth.refresh(), (user) => {
      if (user) this.revision.update((value) => value + 1);
    });
  }

  protected status(status: string) {
    switch (status) {
      case 'pending':
        return this.tr('قيد المراجعة', 'Under review');
      case 'active':
        return this.tr('مقبول', 'Approved');
      case 'rejected':
        return this.tr('مرفوض', 'Rejected');
      case 'suspended':
        return this.tr('موقوف', 'Suspended');
      default:
        return this.locale.t('unavailable');
    }
  }
}

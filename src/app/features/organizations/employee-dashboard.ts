import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { Locale } from '../../core/locale';

@Component({
  imports: [RouterLink],
  template: `
    <section class="card grid gap-4">
      <h1 class="text-3xl">{{ tr('لوحة الموظف', 'Employee workspace') }}</h1>
      <p class="muted">
        {{
          tr(
            'الموارد المعيّنة لك فقط تظهر هنا.',
            'Only resources assigned to you are available here.'
          )
        }}
      </p>
      @if (auth.context(); as context) {
        <p>{{ context.organization.name_ar || context.organization.name_en }}</p>
      }
      <nav class="grid gap-2 sm:grid-cols-2" aria-label="Employee workspace">
        <a class="button" routerLink="properties">{{
          tr('العقارات المعيّنة لي', 'Assigned properties')
        }}</a>
        <a class="button" routerLink="listings">{{
          tr('الإعلانات المعيّنة لي', 'Assigned listings')
        }}</a>
        <a class="button secondary" routerLink="contact-requests">{{
          tr('طلبات التواصل', 'Contact requests')
        }}</a>
      </nav>
    </section>
  `,
})
export class EmployeeDashboard {
  protected readonly auth = inject(AuthService);
  private readonly locale = inject(Locale);

  protected tr(ar: string, en: string) {
    return this.locale.current() === 'ar' ? ar : en;
  }
}

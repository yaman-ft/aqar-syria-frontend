import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { map, Observable, of } from 'rxjs';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { OwnerEditor } from '../owner/owner-editor';
import { OwnerRequestState } from '../owner/owner-request-state';
import {
  Invitation,
  OrganizationApi,
  OrganizationMember,
  OrganizationPage,
} from './organization-api';

@Component({
  imports: [DatePipe, ReactiveFormsModule, RouterLink, OwnerRequestState],
  template: `
    <h1 class="text-3xl mb-4">
      {{ invitations ? tr('الدعوات', 'Invitations') : tr('الموظفون', 'Employees') }}
    </h1>
    <a class="text-link" routerLink="/account/organization">{{
      locale.t('organizationWorkspace')
    }}</a>
    <app-owner-request-state [loading]="loading()" [error]="error()" [fields]="fields()" />
    @if (organization(); as id) {
      @if (invitations) {
        <form class="card my-4 grid gap-3" (submit)="$event.preventDefault(); invite(id)">
          <label class="field"
            >{{ locale.t('email')
            }}<input type="email" [formControl]="email" maxlength="255" required
          /></label>
          <p>{{ tr('تُرسل الدعوة بدور موظف.', 'This invitation is for the employee role.') }}</p>
          <button type="submit" class="button" [disabled]="email.invalid || busy()">
            {{ tr('إنشاء دعوة', 'Create invitation') }}
          </button>
          @if (notice() === id) {
            <p role="status">{{ tr('أُنشئت الدعوة.', 'The invitation was created.') }}</p>
          }
        </form>
      }
      @if (visiblePage(); as result) {
        @if (!invitations) {
          <label class="field mt-4">
            {{ tr('البحث في صفحة الموظفين', 'Search this employee page') }}
            <input #search type="search" [value]="query()" (input)="query.set(search.value)" />
          </label>
        }
        <div class="grid gap-3 mt-4">
          @for (entry of results(); track entry.id) {
            <article class="card grid gap-2 break-words">
              @if ('user' in entry) {
                <h2 dir="auto">{{ entry.user.first_name }} {{ entry.user.last_name }}</h2>
                <p>
                  <bdi>{{ entry.user.email }}</bdi>
                </p>
                <p>{{ status(entry.membership_status) }}</p>
                @for (role of entry.roles; track role) {
                  <span>{{ status(role) }}</span>
                }
                @if (entry.joined_at) {
                  <p>{{ entry.joined_at | date: 'mediumDate' }}</p>
                }
                @if (entry.job_title) {
                  <p dir="auto">{{ entry.job_title }}</p>
                }
                <div class="flex flex-wrap gap-2">
                  <button
                    type="button"
                    class="button secondary"
                    [disabled]="busy()"
                    (click)="changeStatus(id, entry)"
                  >
                    {{
                      entry.membership_status === 'active'
                        ? tr('إيقاف العضوية', 'Suspend membership')
                        : tr('إعادة تفعيل العضوية', 'Reactivate membership')
                    }}
                  </button>
                  @if (!entry.roles.includes('developer')) {
                    <button
                      type="button"
                      class="button secondary"
                      [disabled]="busy()"
                      (click)="changeRole(id, entry)"
                    >
                      {{
                        entry.roles.includes('company_admin')
                          ? tr('تعيين كموظف', 'Change to employee')
                          : tr('تعيين كمدير', 'Change to administrator')
                      }}
                    </button>
                  }
                </div>
              } @else {
                <h2>
                  <bdi>{{ entry.email }}</bdi>
                </h2>
                <p>{{ status(entry.is_expired ? 'expired' : entry.status) }}</p>
                <p>{{ entry.expires_at | date: 'mediumDate' }}</p>
                @if (entry.status === 'pending') {
                  <button
                    type="button"
                    class="button secondary justify-self-start"
                    [disabled]="busy()"
                    (click)="reissue(id, entry.email)"
                  >
                    {{ tr('إعادة إصدار الدعوة', 'Reissue invitation') }}
                  </button>
                }
              }
            </article>
          } @empty {
            <p>{{ tr('لا توجد سجلات.', 'No records yet.') }}</p>
          }
          <div class="flex gap-2">
            <button
              type="button"
              class="button secondary"
              [disabled]="page() === 1 || loading()"
              (click)="paginate(-1)"
            >
              {{ tr('السابق', 'Previous') }}
            </button>
            <button
              type="button"
              class="button secondary"
              [disabled]="!result.links.next || loading()"
              (click)="paginate(1)"
            >
              {{ locale.t('next') }}
            </button>
          </div>
        </div>
      }
    } @else {
      <p>{{ tr('اختر مؤسسة تديرها.', 'Select an organization you administer.') }}</p>
    }
  `,
})
export class OrganizationTeam extends OwnerEditor {
  private readonly organizations = inject(OrganizationApi);
  private readonly permissions = inject(AuthPermissions);
  protected readonly invitations = this.route.snapshot.data['invitations'] === true;
  protected readonly query = signal('');
  protected readonly page = signal(1);
  protected readonly email = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.email, Validators.maxLength(255)],
  });
  protected readonly notice = signal<number | null>(null);
  protected readonly organization = computed(() =>
    this.permissions.hasOrganizationRole('company_admin')
      ? (this.auth.context()?.organization.id ?? null)
      : null,
  );
  private readonly result = signal<{
    organization: number;
    page: OrganizationPage<Invitation | OrganizationMember>;
  } | null>(null);
  private readonly revision = signal(0);
  protected readonly visiblePage = computed(() => {
    const entry = this.result();
    return entry?.organization === this.organization() ? entry.page : null;
  });

  protected readonly results = computed(() =>
    (this.visiblePage()?.data ?? []).filter(
      (entry) =>
        !('user' in entry) ||
        [entry.user.first_name, entry.user.last_name, entry.user.email]
          .join(' ')
          .toLocaleLowerCase()
          .includes(this.query().trim().toLocaleLowerCase()),
    ),
  );

  constructor() {
    super();
    this.watch(
      () => {
        const organization = this.organization();
        const page = this.page();
        this.revision();
        this.result.set(null);
        this.error.set(null);
        if (organization === null) return of(null);
        const request: Observable<OrganizationPage<Invitation | OrganizationMember>> = this
          .invitations
          ? this.organizations.invitations(organization, page)
          : this.organizations.team(organization, page);
        return request.pipe(map((result) => ({ organization, page: result })));
      },
      (result) => this.result.set(result),
    );
  }

  protected dirty() {
    return this.email.dirty;
  }
  protected paginate(delta: number) {
    this.page.update((page) => page + delta);
  }

  protected invite(organization: number) {
    if (this.email.invalid || this.organization() !== organization) return;
    this.sendInvitation(organization, this.email.value.trim(), true);
  }

  protected reissue(organization: number, email: string) {
    if (
      this.organization() !== organization ||
      !window.confirm(
        this.tr('إعادة إصدار الدعوة لهذا الموظف؟', 'Reissue this employee invitation?'),
      )
    )
      return;
    this.sendInvitation(organization, email, false);
  }

  private sendInvitation(organization: number, email: string, resetForm: boolean) {
    this.notice.set(null);
    this.mutate(this.organizations.invite(organization, email), () => {
      if (this.organization() !== organization) return;
      this.notice.set(organization);
      if (resetForm) this.email.reset();
      this.page.set(1);
      this.revision.update((value) => value + 1);
    });
  }

  protected changeStatus(organization: number, member: OrganizationMember) {
    if (this.organization() !== organization || !this.confirmChange()) return;
    const membership_status = member.membership_status === 'active' ? 'suspended' : 'active';
    this.mutate(
      this.organizations.updateMember(organization, member.id, { membership_status }),
      () => this.updated(),
    );
  }

  protected changeRole(organization: number, member: OrganizationMember) {
    if (this.organization() !== organization || !this.confirmChange()) return;
    const role = member.roles.includes('company_admin') ? 'company_employee' : 'company_admin';
    this.mutate(this.organizations.updateMember(organization, member.id, { role }), () =>
      this.updated(),
    );
  }

  private confirmChange() {
    return window.confirm(
      this.tr('هل تريد تغيير صلاحيات العضوية؟', 'Change this membership’s access?'),
    );
  }

  private updated() {
    this.revision.update((value) => value + 1);
    this.auth.refreshContext().pipe(takeUntilDestroyed(this.destroy)).subscribe();
  }

  protected status(status: string) {
    switch (status) {
      case 'company_admin':
        return this.locale.t('companyAdminRole');
      case 'company_employee':
        return this.locale.t('employeeRole');
      case 'developer':
        return this.locale.t('developerRole');
      case 'active':
        return this.tr('نشط', 'Active');
      case 'suspended':
        return this.tr('موقوف', 'Suspended');
      case 'pending':
        return this.tr('بانتظار الرد', 'Awaiting response');
      case 'accepted':
        return this.tr('مقبولة', 'Accepted');
      case 'rejected':
        return this.tr('مرفوضة', 'Rejected');
      case 'expired':
        return this.tr('منتهية', 'Expired');
      case 'revoked':
        return this.tr('ملغاة', 'Revoked');
      default:
        return this.locale.t('unavailable');
    }
  }
}

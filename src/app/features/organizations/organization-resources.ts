import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { map, of } from 'rxjs';
import { AuthPermissions } from '../../core/auth/auth-permissions';
import { OwnerPage } from '../owner/owner-page';
import { OwnerRequestState } from '../owner/owner-request-state';
import { ownerLabel } from '../owner/owner-labels';
import { OrganizationApi, OrganizationMember } from './organization-api';

type Resource =
  | { kind: 'properties'; id: string; area: string }
  | { kind: 'listings'; id: number; title: string; status: string };
type Assignment = {
  id: number;
  organization_member_id: number;
  assigned_at: string;
  unassigned_at: string | null;
};

@Component({
  imports: [DatePipe, RouterLink, OwnerRequestState],
  template: `
    <h1 class="text-3xl mb-4">
      {{ kind === 'properties' ? locale.t('organizationProperties') : locale.t('listings') }}
    </h1>
    <a class="text-link" routerLink="/account/organization">{{
      locale.t('organizationWorkspace')
    }}</a>
    @if (canCreate()) {
      <a class="button ms-4" routerLink="new">{{
        kind === 'properties' ? locale.t('ownerAddProperty') : tr('إنشاء إعلان', 'Create listing')
      }}</a>
    }
    <app-owner-request-state [loading]="loading()" [error]="error()" [fields]="fields()" />
    @if (organization(); as id) {
      @if (canAssign()) {
        <section class="card grid gap-2 my-4">
          <h2>{{ locale.t('organizationAssignments') }}</h2>
          <label class="field"
            >{{ tr('الموظف المؤهل', 'Eligible employee') }}
            <select #members (change)="chooseMember(members.value)" [value]="member() ?? ''">
              <option value="">{{ tr('اختر موظفاً', 'Choose employee') }}</option>
              @for (employee of employees(); track employee.id) {
                <option [value]="employee.id">
                  {{ employee.user.first_name }} {{ employee.user.last_name }} ·
                  {{ employee.user.email }}
                </option>
              }
            </select>
          </label>
          <div class="flex flex-wrap gap-2">
            <button
              type="button"
              class="button secondary"
              [disabled]="loading() || memberPage() === 1"
              (click)="paginateMembers(-1)"
            >
              {{ locale.t('prev') }}
            </button>
            <button
              type="button"
              class="button secondary"
              [disabled]="loading() || !moreMembers()"
              (click)="paginateMembers(1)"
            >
              {{ locale.t('next') }}
            </button>
          </div>
          @if (saved()) {
            <p role="status">{{ tr('تم تحديث التعيين.', 'Assignment updated.') }}</p>
          }
        </section>
      }
      <div class="grid gap-3 mt-4">
        @for (resource of resources(); track resource.id) {
          <article class="card grid gap-2 break-words">
            @if (resource.kind === 'listings') {
              <h2 dir="auto">{{ resource.title }}</h2>
              <p>{{ label(resource.status, locale.current()) }} · #{{ resource.id }}</p>
            } @else {
              <h2>{{ tr('العقار', 'Property') }}</h2>
              <p>
                <bdi>{{ resource.id }}</bdi> · {{ resource.area }} m²
              </p>
              @if (canCreate()) {
                <a
                  class="text-link"
                  [routerLink]="[resource.id, 'edit']"
                  [queryParams]="{ location: true }"
                >
                  {{ tr('مراجعة موقع العقار', 'Review property location') }}
                </a>
              }
            }
            @if (
              canCreate() &&
              resource.kind === 'listings' &&
              (resource.status === 'draft' || resource.status === 'rejected')
            ) {
              <button
                type="button"
                class="button justify-self-start"
                [disabled]="busy()"
                (click)="submit(id, resource)"
              >
                {{ tr('إرسال للمراجعة', 'Submit for review') }}
              </button>
            }
            @if (canAssign()) {
              <div class="flex flex-wrap gap-2">
                <button
                  type="button"
                  class="button"
                  [disabled]="busy() || !member()"
                  (click)="assign(id, resource, true)"
                >
                  {{ tr('تعيين الموظف', 'Assign employee') }}
                </button>
                <button
                  type="button"
                  class="button secondary"
                  [disabled]="busy() || !member()"
                  (click)="assign(id, resource, false)"
                >
                  {{ tr('إزالة التعيين', 'Remove assignment') }}
                </button>
                @if (resource.kind === 'listings') {
                  <button
                    type="button"
                    class="button secondary"
                    (click)="toggleHistory(resource.id)"
                  >
                    {{ tr('سجل التعيينات', 'Assignment history') }}
                  </button>
                }
              </div>
            }
            @if (historyId() === resource.id && history(); as records) {
              @for (record of records; track record.id) {
                <p>
                  {{ tr('عضوية', 'Membership') }} #{{ record.organization_member_id }} ·
                  {{ record.assigned_at | date: 'mediumDate' }} ·
                  {{ record.unassigned_at ? tr('منتهي', 'Ended') : tr('نشط', 'Active') }}
                </p>
              } @empty {
                <p>{{ tr('لا توجد تعيينات في هذا السجل.', 'No assignments in this history.') }}</p>
              }
              <div class="flex gap-2">
                <button
                  type="button"
                  class="button secondary"
                  [disabled]="loading() || historyPage() === 1"
                  (click)="paginateHistory(-1)"
                >
                  {{ locale.t('prev') }}
                </button>
                <button
                  type="button"
                  class="button secondary"
                  [disabled]="loading() || !moreHistory()"
                  (click)="paginateHistory(1)"
                >
                  {{ locale.t('next') }}
                </button>
              </div>
            }
          </article>
        } @empty {
          @if (!loading() && !error()) {
            <p>
              {{
                tr(
                  'لا توجد سجلات لهذه المؤسسة في هذه الصفحة.',
                  'No records for this organization on this page.'
                )
              }}
            </p>
          }
        }
        <div class="flex gap-2">
          <button
            type="button"
            class="button secondary"
            [disabled]="loading() || page() === 1"
            (click)="paginate(-1)"
          >
            {{ locale.t('prev') }}
          </button>
          <button
            type="button"
            class="button secondary"
            [disabled]="loading() || !more()"
            (click)="paginate(1)"
          >
            {{ locale.t('next') }}
          </button>
        </div>
      </div>
    }
  `,
})
export class OrganizationResources extends OwnerPage {
  private readonly organizations = inject(OrganizationApi);
  private readonly permissions = inject(AuthPermissions);
  protected readonly kind: 'properties' | 'listings' = this.route.snapshot.data['resource'];
  protected readonly organization = computed(() => this.auth.context()?.organization.id ?? null);
  protected readonly canAssign = computed(() =>
    this.permissions.hasOrganizationRole('company_admin'),
  );
  protected readonly canCreate = computed(
    () => this.canAssign() || this.permissions.hasOrganizationRole('developer'),
  );
  protected readonly label = ownerLabel;
  protected readonly page = signal(1);
  protected readonly memberPage = signal(1);
  protected readonly resources = signal<Resource[]>([]);
  protected readonly employees = signal<OrganizationMember[]>([]);
  protected readonly member = signal<number | null>(null);
  protected readonly more = signal(false);
  protected readonly moreMembers = signal(false);
  protected readonly saved = signal(false);
  protected readonly historyId = signal<number | null>(null);
  protected readonly historyPage = signal(1);
  protected readonly history = signal<Assignment[] | null>(null);
  protected readonly moreHistory = signal(false);
  private readonly historyRevision = signal(0);
  private readonly resourceRevision = signal(0);

  constructor() {
    super();
    this.watch(
      () => {
        const org = this.organization();
        const page = this.page();
        this.resourceRevision();
        this.resources.set([]);
        this.more.set(false);
        if (org === null) return of({ data: [], next: false });
        if (this.kind === 'properties') {
          return this.organizations.properties(org, page).pipe(
            map((result) => ({
              data: result.data
                .filter((row) => row.organization_id === org)
                .map((row): Resource => ({ kind: 'properties', id: row.id, area: row.total_area })),
              next: Boolean(result.links.next),
            })),
          );
        }
        return this.organizations.listings(page).pipe(
          map((result) => ({
            data: result.data
              .filter((row) => row.organization_id === org)
              .map((row): Resource => ({
                kind: 'listings',
                id: row.id,
                title: row.title,
                status: row.publication_status,
              })),
            next: Boolean(result.links.next),
          })),
        );
      },
      ({ data, next }) => {
        this.resources.set(data);
        this.more.set(next);
      },
    );

    this.watch(
      () => {
        const org = this.organization();
        const page = this.memberPage();
        this.employees.set([]);
        this.member.set(null);
        this.saved.set(false);
        return org !== null && this.canAssign() ? this.organizations.team(org, page) : of(null);
      },
      (result) => {
        this.employees.set(
          result?.data.filter(
            (member) =>
              member.membership_status === 'active' && member.roles.includes('company_employee'),
          ) ?? [],
        );
        this.moreMembers.set(Boolean(result?.links.next));
      },
    );

    this.watch(
      () => {
        const org = this.organization();
        const listing = this.historyId();
        const page = this.historyPage();
        this.historyRevision();
        const visible = this.resources().some(
          (resource) => resource.kind === 'listings' && resource.id === listing,
        );
        this.history.set(null);
        return org !== null && listing !== null && visible && this.canAssign()
          ? this.organizations.assignmentHistory(listing, page)
          : of(null);
      },
      (result) => {
        this.history.set(result?.data ?? null);
        this.moreHistory.set(Boolean(result?.next_page_url));
      },
    );
  }

  protected submit(org: number, resource: Extract<Resource, { kind: 'listings' }>) {
    if (org !== this.organization() || !this.canCreate() || !this.resources().includes(resource))
      return;
    if (!window.confirm(this.tr('إرسال الإعلان للمراجعة؟', 'Submit this listing for review?')))
      return;
    this.mutate(this.api.listingAction(resource.id, 'submit'), () =>
      this.resourceRevision.update((value) => value + 1),
    );
  }

  protected chooseMember(value: string) {
    this.member.set(this.employees().find((employee) => String(employee.id) === value)?.id ?? null);
    this.saved.set(false);
  }

  protected assign(org: number, resource: Resource, active: boolean) {
    const member = this.member();
    if (
      !member ||
      this.organization() !== org ||
      !this.canAssign() ||
      !this.resources().includes(resource)
    )
      return;
    if (!active && !window.confirm(this.tr('هل تريد إزالة التعيين؟', 'Remove this assignment?')))
      return;
    this.saved.set(false);
    this.mutate(this.organizations.assign(resource, member, active), () => {
      if (org !== this.organization()) return;
      this.saved.set(true);
      this.historyRevision.update((value) => value + 1);
    });
  }

  protected paginate(delta: number) {
    this.historyId.set(null);
    this.page.update((page) => page + delta);
  }
  protected paginateMembers(delta: number) {
    this.memberPage.update((page) => page + delta);
  }
  protected paginateHistory(delta: number) {
    this.historyPage.update((page) => page + delta);
  }
  protected toggleHistory(id: number) {
    this.historyPage.set(1);
    this.historyId.update((current) => (current === id ? null : id));
  }
}

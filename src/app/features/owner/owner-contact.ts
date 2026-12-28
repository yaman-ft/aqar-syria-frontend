import { OwnerRequestState } from './owner-request-state';
import { DatePipe } from '@angular/common';
import { Component, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { map, of } from 'rxjs';
import { RouterLink } from '@angular/router';
import { Contact, ContactStatus } from './owner-api';
import { ownerLabel } from './owner-labels';
import { OwnerPage } from './owner-page';

@Component({
  imports: [OwnerRequestState, DatePipe, ReactiveFormsModule, RouterLink],
  styleUrl: './owner.css',
  templateUrl: './owner-contact.html',
})
export class OwnerContact extends OwnerPage {
  protected readonly organizationMode = this.route.snapshot.data['organization'] === true;
  protected readonly id = Number(this.route.snapshot.paramMap.get('id'));
  protected readonly contact = signal<Contact | null>(null);
  protected readonly note = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(1000)],
  });
  protected readonly label = ownerLabel;
  private readonly refresh = signal(0);

  constructor() {
    super();
    this.watch(
      () => {
        this.refresh();
        if (!this.organizationMode) return this.api.contact(this.id);
        this.contact.set(null);
        this.note.reset();
        this.error.set(null);
        const organization = this.auth.context()?.organization.id;
        if (!organization) return of(null);
        return this.api.contact(this.id, organization).pipe(
          map((contact) => {
            if (contact.organization_id !== organization)
              throw new HttpErrorResponse({ status: 404 });
            return contact;
          }),
        );
      },
      (result) => this.contact.set(result),
    );
  }

  protected setStatus(status: Exclude<ContactStatus, 'new'>) {
    if (!this.canManage()) return;
    if (
      status === 'closed' &&
      !window.confirm(
        this.tr(
          'إغلاق طلب التواصل نهائي. هل تريد المتابعة؟',
          'Closing this request is final. Continue?',
        ),
      )
    )
      return;
    this.mutate(this.api.contactStatus(this.id, status), () =>
      this.refresh.update((number) => number + 1),
    );
  }

  private canManage() {
    const contact = this.contact();
    return (
      !!contact &&
      (!this.organizationMode || contact.organization_id === this.auth.context()?.organization.id)
    );
  }

  protected addNote() {
    if (!this.canManage() || this.note.invalid || !this.note.value.trim()) return;
    this.mutate(this.api.contactNote(this.id, this.note.value.trim()), () => {
      this.note.reset();
      this.refresh.update((number) => number + 1);
    });
  }
}

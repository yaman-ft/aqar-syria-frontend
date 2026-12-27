import { OwnerRequestState } from './owner-request-state';
import { DatePipe } from '@angular/common';
import { Component, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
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
        return this.api.contact(this.id);
      },
      (result) => this.contact.set(result),
    );
  }

  protected setStatus(status: Exclude<ContactStatus, 'new'>) {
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

  protected addNote() {
    if (this.note.invalid || !this.note.value.trim()) return;
    this.mutate(this.api.contactNote(this.id, this.note.value.trim()), () => {
      this.note.reset();
      this.refresh.update((number) => number + 1);
    });
  }
}

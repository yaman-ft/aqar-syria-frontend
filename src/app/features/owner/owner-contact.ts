import { OwnerRequestState } from './owner-request-state';
import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { map, of } from 'rxjs';
import { RouterLink } from '@angular/router';
import { NotificationCount } from '../account/notification-count';
import { Feedback } from '../../core/feedback/feedback.service';
import { Contact, ContactDecision, ContactStatus } from './owner-api';
import { contactDecisionLabel, ownerLabel } from './owner-labels';
import { OwnerPage } from './owner-page';

@Component({
  imports: [OwnerRequestState, DatePipe, ReactiveFormsModule, RouterLink],
  styles: `
    dialog {
      margin: auto;
      inline-size: min(28rem, calc(100% - 2rem));
    }
    dialog::backdrop {
      background: rgb(15 23 42 / 45%);
    }
  `,
  styleUrl: './owner.css',
  templateUrl: './owner-contact.html',
})
export class OwnerContact extends OwnerPage {
  protected readonly organizationMode = this.route.snapshot.data['organization'] === true;
  private readonly notifications = inject(NotificationCount);
  private readonly contactFeedback = inject(Feedback);
  protected readonly consent = new FormControl(false, { nonNullable: true });
  protected readonly id = Number(this.route.snapshot.paramMap.get('id'));
  protected readonly contact = signal<Contact | null>(null);
  protected readonly channel = signal<string | null>(null);
  protected readonly note = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(1000)],
  });
  protected readonly label = ownerLabel;
  protected readonly decisionLabel = contactDecisionLabel;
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
    this.watch(
      () => {
        const contact = this.contact();
        this.channel.set(null);
        return contact
          ? this.scoped(this.api.listing(contact.listing_id, this.organizationMode))
          : of(null);
      },
      (listing) => {
        const number = listing?.contact_whatsapp?.replace(/[ ()-]/g, '') ?? '';
        this.channel.set(/^\+[1-9]\d{7,14}$/.test(number) ? number : null);
      },
    );
  }

  protected decide(decision: Exclude<ContactDecision, 'pending'>) {
    if (!this.canManage()) return;
    if (decision === 'approved' && (!this.consent.value || !this.channel())) return;
    if (
      decision !== 'approved' &&
      !window.confirm(
        decision === 'rejected'
          ? this.tr('رفض طلب التواصل؟', 'Reject this contact request?')
          : this.tr(
              'سحب الموافقة على مشاركة قناة التواصل؟',
              'Revoke consent to disclose the contact channel?',
            ),
      )
    )
      return;
    this.mutate(this.api.contactDecision(this.id, decision), () => {
      this.contact.set(null);
      this.consent.reset();
      this.contactFeedback.show(
        decision === 'approved'
          ? 'contactApprovalSuccess'
          : decision === 'rejected'
            ? 'contactRejectionSuccess'
            : 'contactRevocationSuccess',
        'success',
      );
      this.notifications.refreshContactRequests();
      this.refresh.update((number) => number + 1);
    });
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
    this.mutate(this.api.contactStatus(this.id, status), () => {
      this.contactFeedback.show('contactStatusSuccess', 'success');
      this.refresh.update((number) => number + 1);
    });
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
      this.contactFeedback.show('contactNoteSuccess', 'success');
      this.refresh.update((number) => number + 1);
    });
  }
}

import { Component, inject } from '@angular/core';
import { Feedback, NoticeTone } from '../core/feedback/feedback.service';
import { Locale } from '../core/locale';

@Component({
  selector: 'app-toast-viewport',
  template: `
    <div class="stack">
      @for (notice of feedback.notices(); track notice.id) {
        <div class="toast" [attr.data-tone]="notice.tone">
          <span class="icon pi" [class]="icons[notice.tone]" aria-hidden="true"></span>
          <div [attr.role]="notice.tone === 'error' ? 'alert' : 'status'">
            <strong>{{ locale.t(titles[notice.tone]) }}</strong>
            <p>{{ locale.t(notice.message) }}</p>
          </div>
          <button
            type="button"
            [attr.aria-label]="locale.t('close')"
            (click)="feedback.dismiss(notice.id)"
          >
            <i class="pi pi-times" aria-hidden="true"></i>
          </button>
        </div>
      }
    </div>
  `,
  styleUrl: './toast-viewport.css',
})
export class ToastViewport {
  protected readonly feedback = inject(Feedback);
  protected readonly locale = inject(Locale);
  protected readonly icons: Record<NoticeTone, string> = {
    success: 'pi-check',
    info: 'pi-info-circle',
    error: 'pi-exclamation-circle',
  };
  protected readonly titles = {
    success: 'toastSuccess',
    info: 'toastInfo',
    error: 'toastError',
  } as const;
}

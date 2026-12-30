import { Injectable, signal } from '@angular/core';
import type { Locale } from '../locale';

type Message = Parameters<Locale['t']>[0];
export type NoticeTone = 'success' | 'info' | 'error';
export interface Notice {
  id: number;
  message: Message;
  tone: NoticeTone;
  dedupeKey: string;
}

@Injectable({ providedIn: 'root' })
export class Feedback {
  private readonly queue = signal<readonly Notice[]>([]);
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();
  private nextId = 0;
  readonly notices = this.queue.asReadonly();

  show(message: Message, tone: NoticeTone = 'info', dedupeKey = `${tone}:${message}`) {
    if (this.queue().some((notice) => notice.dedupeKey === dedupeKey)) return;
    if (this.queue().length >= 4) this.dismiss(this.queue()[0].id);
    const id = ++this.nextId;
    this.queue.update((queue) => [...queue, { id, message, tone, dedupeKey }]);
    if (tone === 'success')
      this.timers.set(
        id,
        setTimeout(() => this.dismiss(id), 6500),
      );
  }

  dismiss(id: number) {
    clearTimeout(this.timers.get(id));
    this.timers.delete(id);
    this.queue.update((queue) => queue.filter((notice) => notice.id !== id));
  }
}

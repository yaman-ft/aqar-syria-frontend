import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { Locale } from '../../core/locale';
import { ListingMedia, mediaPath } from './market.models';

@Component({
  selector: 'app-listing-gallery',
  templateUrl: './listing-gallery.html',
  styleUrl: './listing-gallery.css',
})
export class ListingGallery {
  protected readonly locale = inject(Locale);
  readonly media = input.required<readonly ListingMedia[]>();
  readonly slug = input.required<string>();
  readonly title = input.required<string>();
  protected readonly index = signal(0);
  protected readonly failures = signal<ReadonlySet<string>>(new Set());
  protected readonly items = computed(() =>
    [...this.media()]
      .sort((a, b) => Number(b.is_cover) - Number(a.is_cover) || a.sort_order - b.sort_order)
      .flatMap((item) => {
        const display = mediaPath(this.slug(), item, 'display');
        const thumbnail = mediaPath(this.slug(), item, 'thumbnail');
        return display ? [{ item, display, thumbnail }] : [];
      }),
  );
  protected readonly active = computed(() => this.items()[this.index()]);
  private touchStart: { pointerId: number; x: number } | null = null;
  private swiped = false;

  constructor() {
    effect(() => {
      this.slug();
      this.index.set(0);
      this.failures.set(new Set());
    });
  }
  protected step(delta: number) {
    const length = this.items().length;
    if (length) this.index.update((index) => (index + delta + length) % length);
  }
  protected keyboard(event: KeyboardEvent) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const forward =
      this.locale.current() === 'ar' ? event.key === 'ArrowLeft' : event.key === 'ArrowRight';
    this.step(forward ? 1 : -1);
  }
  protected pointerStart(event: PointerEvent) {
    this.swiped = false;
    if (event.pointerType === 'touch' && event.isPrimary)
      this.touchStart = { pointerId: event.pointerId, x: event.clientX };
  }
  protected pointerEnd(event: PointerEvent) {
    if (this.touchStart?.pointerId !== event.pointerId) return;
    const distance = event.clientX - this.touchStart.x;
    this.cancelPointer(event);
    if (Math.abs(distance) > 40) {
      this.swiped = true;
      this.step(distance > 0 === (this.locale.current() === 'ar') ? 1 : -1);
    }
  }

  protected enlarge(event: MouseEvent, dialog: HTMLDialogElement) {
    if (!this.swiped || event.detail === 0) dialog.showModal();
    this.swiped = false;
  }

  protected cancelPointer(event: PointerEvent) {
    if (this.touchStart?.pointerId === event.pointerId) this.touchStart = null;
  }
  protected failed(path: string) {
    this.failures.update((paths) => new Set([...paths, path]));
  }
}

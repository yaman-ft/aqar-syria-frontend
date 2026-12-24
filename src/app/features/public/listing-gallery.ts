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
  private touchStart: number | null = null;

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
    this.touchStart = event.pointerType === 'touch' ? event.clientX : null;
  }
  protected pointerEnd(event: PointerEvent) {
    if (this.touchStart === null) return;
    const distance = event.clientX - this.touchStart;
    this.touchStart = null;
    if (Math.abs(distance) > 40)
      this.step(distance > 0 === (this.locale.current() === 'ar') ? 1 : -1);
  }
  protected failed(path: string) {
    this.failures.update((paths) => new Set([...paths, path]));
  }
}

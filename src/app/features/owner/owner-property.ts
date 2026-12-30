import { PublicLocationPreview } from './public-location-preview';
import { OwnerRequestState } from './owner-request-state';
import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { forkJoin, map, Observable, of, switchMap } from 'rxjs';
import { Media, Property, Verification } from './owner-api';
import { ownerLabel } from './owner-labels';
import { IdentityReview } from '../account/identity-review';
import { OwnerPage } from './owner-page';

@Component({
  imports: [OwnerRequestState, RouterLink, PublicLocationPreview, IdentityReview],
  styleUrl: './owner.css',
  templateUrl: './owner-property.html',
})
export class OwnerProperty extends OwnerPage {
  private readonly router = inject(Router);
  protected readonly id = this.route.snapshot.paramMap.get('id') ?? '';
  protected readonly mode: 'media' | 'verification' | 'detail' =
    this.route.snapshot.data['mode'] ?? 'detail';
  protected readonly base = [this.workspace + '/properties', this.id];
  protected readonly property = signal<Property | null>(null);
  protected readonly images = signal<Media[]>([]);
  protected readonly verification = signal<Verification | null>(null);
  protected readonly files = signal<File[]>([]);
  protected readonly previews = signal<{ file: File; url: string }[]>([]);
  protected readonly uploadProgress = signal<number | null>(null);
  protected readonly uploadDone = signal(false);
  protected readonly uncertainUpload = signal(false);
  protected readonly label = ownerLabel;
  private readonly refresh = signal(0);

  constructor() {
    super();
    this.watch(
      () => {
        this.refresh();
        const source: Observable<Property> = this.organizationScope
          ? this.scoped(this.api.managedProperty(this.id)).pipe(
              map((property) => ({ ...property, location_trail: [] })),
            )
          : this.api.property(this.id);
        return source.pipe(
          switchMap((property) =>
            forkJoin({
              property: of(property),
              images: this.mode === 'media' ? this.api.media(this.id) : of([]),
              verification:
                this.mode !== 'media' && !this.organizationScope && this.manager()
                  ? this.api.verification(this.id)
                  : of(null),
            }),
          ),
        );
      },
      ({ property, images, verification }) => {
        this.property.set(property);
        this.images.set(images);
        this.verification.set(verification);
        this.uncertainUpload.set(false);
      },
    );
    this.destroy.onDestroy(() => this.clearFiles());
  }

  protected reload() {
    this.error.set(null);
    this.refresh.update((number) => number + 1);
  }
  protected thumbnail(image: Media) {
    return this.api.thumbnail(this.id, image.id);
  }

  protected select(event: Event, image: boolean) {
    this.clearFiles();
    this.error.set(null);
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    this.uploadDone.set(false);
    const limits = this.property()?.media_limits;
    const validTypes = image
      ? ['image/jpeg', 'image/png', 'image/webp']
      : ['application/pdf', 'image/jpeg', 'image/png'];
    if (files.some((file) => !validTypes.includes(file.type))) {
      input.value = '';
      this.error.set(image ? 'uploadUnsupported' : 'invalid');
      return;
    }
    const size = files.reduce((bytes, file) => bytes + file.size, 0);
    if (
      image &&
      limits &&
      (files.length + this.images().length > limits.max_images ||
        (limits.max_batch_files && files.length > limits.max_batch_files) ||
        (limits.max_request_bytes && size >= limits.max_request_bytes) ||
        files.some((file) => file.size > limits.max_kibibytes * 1024))
    ) {
      input.value = '';
      this.error.set('uploadTooLarge');
      return;
    }
    this.files.set(files);
    if (image) this.previews.set(files.map((file) => ({ file, url: URL.createObjectURL(file) })));
  }

  protected upload(input: HTMLInputElement) {
    if (this.busy() || !this.files().length || this.uncertainUpload()) return;
    const upload = this.api.upload(this.id, this.files(), (percent) =>
      this.uploadProgress.set(percent),
    );
    this.uploadProgress.set(0);
    this.uncertainUpload.set(true);
    this.clearFiles();
    input.value = '';
    this.mutate(upload, () => {
      this.uploadDone.set(true);
      this.reload();
    });
  }

  protected saveAlt(image: Media, text: string) {
    this.mutate(this.api.editMedia(this.id, image.id, text.trim() || null), () => this.reload());
  }
  protected cover(image: Media) {
    this.mutate(this.api.cover(this.id, image.id), () => this.reload());
  }

  protected move(index: number, direction: number) {
    const ids = this.images().map((image) => image.id);
    const next = index + direction;
    if (next < 0 || next >= ids.length) return;
    [ids[index], ids[next]] = [ids[next], ids[index]];
    this.mutate(this.api.reorder(this.id, ids), () => this.reload());
  }

  protected deleteImage(image: Media) {
    if (
      window.confirm(
        this.tr(
          'سيؤدي حذف الصورة إلى سحبها من الإعلانات التي تستخدمها. هل تريد المتابعة؟',
          'Deleting this image withdraws it from listings that use it. Continue?',
        ),
      )
    )
      this.mutate(this.api.deleteMedia(this.id, image.id), () => this.reload());
  }

  protected submitVerification(input: HTMLInputElement) {
    this.mutate(this.api.submitVerification(this.id, this.files()), () => {
      input.value = '';
      this.clearFiles();
      this.reload();
    });
  }

  protected deleteProperty() {
    if (
      this.manager() &&
      this.property() &&
      window.confirm(
        this.tr(
          'هل تريد حذف العقار؟ قد تتأثر الإعلانات المرتبطة به.',
          'Delete this property? Its associated listings may be affected.',
        ),
      )
    ) {
      this.mutate(
        this.api.deleteProperty(this.id),
        () => void this.router.navigate([this.workspace + '/properties']),
      );
    }
  }

  private clearFiles() {
    for (const preview of this.previews()) URL.revokeObjectURL(preview.url);
    this.previews.set([]);
    this.files.set([]);
  }
}

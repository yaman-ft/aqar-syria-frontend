import { Component, computed, input, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Locale } from '../../core/locale';
import { MapCanvas } from '../public/map/map-canvas';
import { Property } from './owner-api';

export function publicCenter(
  property: Pick<Property, 'location_visibility' | 'public_latitude' | 'public_longitude'>,
): readonly [number, number] | null {
  if (
    property.location_visibility !== 'approximate' ||
    !property.public_latitude?.trim() ||
    !property.public_longitude?.trim()
  )
    return null;
  const latitude = Number(property.public_latitude);
  const longitude = Number(property.public_longitude);
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? [latitude, longitude] : null;
}

@Component({
  selector: 'app-public-location-preview',
  imports: [MapCanvas, RouterLink],
  template: `
    <section class="grid gap-2 my-4">
      <h2>{{ locale.t('approx') }}</h2>
      @if (center(); as pair) {
        <p>{{ locale.t('approxText') }}</p>
        @defer (on viewport) {
          <app-map-canvas [initialCenter]="pair" [pins]="pins()" />
        } @placeholder {
          <p>{{ locale.t('loading') }}</p>
        }
      } @else {
        <p>
          {{
            property().location_visibility === 'private'
              ? tr(
                  'لن يرى الباحثون علامة على الخريطة لأن الموقع خاص.',
                  'Seekers will see no map marker because the location is private.'
                )
              : tr(
                  'لا يوجد مركز عام معتمد لهذا العقار في بيانات الموقع المحفوظة.',
                  'The saved property has no eligible public center.'
                )
          }}
        </p>
      }
      @if (showEdit()) {
        <a class="text-link" [routerLink]="['/account/owner/properties', property().id, 'edit']">
          {{ tr('مراجعة موقع العقار', 'Review property location') }}
        </a>
      }
    </section>
  `,
})
export class PublicLocationPreview {
  readonly property = input.required<Property>();
  readonly showEdit = input(false);
  protected readonly locale = inject(Locale);
  protected readonly center = computed(() => publicCenter(this.property()));
  protected readonly pins = computed(() => {
    const center = this.center();
    return center
      ? [{ id: 1, latitude: center[0], longitude: center[1], label: this.locale.t('approx') }]
      : [];
  });
  protected tr(ar: string, en: string) {
    return this.locale.current() === 'ar' ? ar : en;
  }
}

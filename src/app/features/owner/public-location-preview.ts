import { Component, computed, input, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Locale } from '../../core/locale';
import { publicCoordinate } from '../public/market.models';
import { MapCanvas } from '../public/map/map-canvas';
import { ManagedProperty } from './owner-api';

export function publicCenter(
  property: Pick<ManagedProperty, 'location_visibility' | 'public_latitude' | 'public_longitude'>,
): readonly [number, number] | null {
  if (property.location_visibility !== 'approximate') return null;
  const latitude = publicCoordinate(property.public_latitude, 90);
  const longitude = publicCoordinate(property.public_longitude, 180);
  return Number.isFinite(latitude) && Number.isFinite(longitude) ? [latitude, longitude] : null;
}

@Component({
  selector: 'app-public-location-preview',
  imports: [MapCanvas, RouterLink],
  template: `
    <section class="grid gap-2 my-4">
      <h2>{{ locale.t('approx') }}</h2>
      @if (center(); as pair) {
        <p>
          {{ locale.t('approxText') }}
          <bdi>{{ property().public_latitude }}, {{ property().public_longitude }}</bdi>
        </p>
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
              : warning()
          }}
        </p>
      }
      @if (showEdit()) {
        <a
          class="text-link"
          [routerLink]="[
            property().organization_id
              ? '/account/organization/properties'
              : '/account/owner/properties',
            property().id,
            'edit',
          ]"
          [queryParams]="{ location: true }"
        >
          {{ tr('مراجعة موقع العقار', 'Review property location') }}
        </a>
      }
    </section>
  `,
})
export class PublicLocationPreview {
  readonly property = input.required<ManagedProperty>();
  readonly showEdit = input(false);
  protected readonly locale = inject(Locale);
  protected readonly center = computed(() => publicCenter(this.property()));
  protected readonly pins = computed(() => {
    const center = this.center();
    return center
      ? [{ id: 1, latitude: center[0], longitude: center[1], label: this.locale.t('approx') }]
      : [];
  });
  protected warning() {
    switch (this.property().public_location_status) {
      case 'invalid_location_reference':
      case 'unsupported_location':
        return this.tr(
          'اختر مدينة أو حيًا صالحًا، أو اجعل الموقع خاصًا.',
          'Select a valid city or district, or set visibility to Private.',
        );
      case 'unconfirmed_or_inactive_location':
        return this.tr(
          'اختر مدينة أو حيًا مؤكدًا ونشطًا، أو اجعل الموقع خاصًا.',
          'Select a confirmed, active city or district, or set visibility to Private.',
        );
      case 'private_coordinate_collision':
        return this.tr(
          'يتطابق المركز العام مع النقطة الخاصة. صحّح المنطقة أو اجعل الموقع خاصًا.',
          'The public center matches the private point. Correct the selected area or set visibility to Private.',
        );
      default:
        return this.tr(
          'لا يوجد مركز عام معتمد للمنطقة المحددة. راجع المدينة أو الحي، أو اجعل الموقع خاصًا.',
          'The selected area has no trusted public center. Review the city or district, or set visibility to Private.',
        );
    }
  }

  protected tr(ar: string, en: string) {
    return this.locale.current() === 'ar' ? ar : en;
  }
}

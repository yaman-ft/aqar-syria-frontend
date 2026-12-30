import { HttpErrorResponse } from '@angular/common/http';
import { KeyValuePipe } from '@angular/common';
import { toSignal } from '@angular/core/rxjs-interop';
import { containsPoint, RegionBoundary } from './location-boundary';
import { Component, computed, inject, signal } from '@angular/core';
import {
  FormControl,
  FormRecord,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of, switchMap } from 'rxjs';
import {
  Attribute,
  AttributeValue,
  availability,
  Location,
  ManagedProperty,
  Property,
  PropertyInput,
  Reference,
} from './owner-api';
import { MapCanvas, MapPin } from '../public/map/map-canvas';
import { PublicLocationPreview } from './public-location-preview';
import { OwnerEditor } from './owner-editor';
import { ownerLabel } from './owner-labels';
import { locationLevelLabel } from '../public/location-hierarchy';

export function attributeValidator(definition: Attribute): ValidatorFn {
  return (control) => {
    const value: AttributeValue = control.value;
    if (value === null || value === '' || (Array.isArray(value) && !value.length))
      return definition.is_required ? { required: true } : null;
    if (definition.data_type === 'decimal' || definition.data_type === 'integer') {
      const decimal = /^-?\d+(?:\.\d{1,3})?$/.test(String(value));
      const valid = definition.data_type === 'decimal' ? decimal : Number.isSafeInteger(value);
      if (!valid) return { format: true };
      if (definition.min_value !== null && Number(value) < Number(definition.min_value))
        return { min: true };
      if (definition.max_value !== null && Number(value) > Number(definition.max_value))
        return { max: true };
    }
    return null;
  };
}

@Component({
  imports: [ReactiveFormsModule, KeyValuePipe, MapCanvas, PublicLocationPreview, RouterLink],
  styleUrl: './owner.css',
  templateUrl: './property-editor.html',
})
export class PropertyEditor extends OwnerEditor {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly router = inject(Router);
  protected readonly organizationMode = this.route.snapshot.data['organization'] === true;
  private readonly organization = this.organizationMode
    ? this.auth.context()?.organization.id
    : undefined;
  protected readonly id = this.route.snapshot.paramMap.get('id');
  protected readonly property = signal<ManagedProperty | null>(null);
  protected readonly types = signal<Reference[]>([]);
  protected readonly amenities = signal<Reference[]>([]);
  protected readonly locations = signal<Location[]>([]);
  protected readonly definitions = signal<Attribute[]>([]);
  protected readonly typeId = signal<number | null>(null);
  protected readonly step = signal(this.route.snapshot.queryParamMap.has('location') ? 1 : 0);
  protected readonly availability = availability;
  protected readonly label = ownerLabel;
  protected readonly form = this.fb.group({
    property_type_id: this.fb.control<number | null>(null, Validators.required),
    location_id: ['', Validators.required],
    total_area: [
      '',
      [Validators.required, Validators.pattern(/^\d{1,10}(?:\.\d{1,2})?$/), Validators.min(0.01)],
    ],
    net_area: ['', [Validators.pattern(/^\d{1,10}(?:\.\d{1,2})?$/), Validators.min(0.01)]],
    private_address: ['', Validators.maxLength(500)],
    private_latitude: [
      '',
      [Validators.pattern(/^-?\d+(?:\.\d{1,6})?$/), Validators.min(-90), Validators.max(90)],
    ],
    private_longitude: [
      '',
      [Validators.pattern(/^-?\d+(?:\.\d{1,6})?$/), Validators.min(-180), Validators.max(180)],
    ],
    location_visibility: this.fb.control<PropertyInput['location_visibility']>('private'),
    availability_status: this.fb.control<PropertyInput['availability_status']>('available'),
    amenity_ids: this.fb.control<number[]>([]),
  });
  private readonly coordinateEdits = toSignal(this.form.valueChanges);
  protected readonly savedPublicPreview = computed(() => {
    this.coordinateEdits();
    const property = this.property();
    const raw = this.form.getRawValue();
    return property &&
      property.location_id === raw.location_id &&
      property.location_visibility === raw.location_visibility &&
      property.private_latitude === (raw.private_latitude || null) &&
      property.private_longitude === (raw.private_longitude || null)
      ? property
      : null;
  });
  protected outsideBoundary() {
    this.coordinateEdits();
    const geometry = this.boundary();
    const raw = this.form.getRawValue();
    if (
      !geometry ||
      !raw.private_latitude ||
      !raw.private_longitude ||
      this.form.controls.private_latitude.invalid ||
      this.form.controls.private_longitude.invalid
    )
      return false;
    const existing = this.property();
    if (
      existing &&
      raw.location_id === existing.location_id &&
      raw.private_latitude === existing.private_latitude &&
      raw.private_longitude === existing.private_longitude
    )
      return false;
    return !containsPoint(geometry, Number(raw.private_longitude), Number(raw.private_latitude));
  }
  protected readonly attributes = new FormRecord<FormControl<AttributeValue>>({});
  protected readonly showMap = signal(false);
  protected readonly privatePin = computed<MapPin[]>(() => {
    this.coordinateEdits();
    const { private_latitude, private_longitude } = this.form.getRawValue();
    if (
      !private_latitude ||
      !private_longitude ||
      this.form.controls.private_latitude.invalid ||
      this.form.controls.private_longitude.invalid
    )
      return [];
    return [
      {
        id: 1,
        latitude: Number(private_latitude),
        longitude: Number(private_longitude),
        label: this.tr('موقع خاص', 'Private location'),
      },
    ];
  });
  private readonly polygon = signal<{ id: string; boundary: RegionBoundary | null } | null>(null);
  protected boundary() {
    const data = this.polygon();
    return data?.id === this.locationParent() ? (data?.boundary ?? null) : null;
  }
  protected readonly locationTrail = signal<Location[]>([]);
  protected readonly locationParent = signal('');
  protected readonly locationOptions = signal<Location[]>([]);
  protected readonly locationPage = signal(1);
  protected readonly locationHasNext = signal(false);
  protected readonly steps = [
    { ar: 'النوع', en: 'Property type' },
    { ar: 'الموقع', en: 'Location' },
    { ar: 'المواصفات', en: 'Specifications' },
    { ar: 'المرافق', en: 'Amenities' },
    { ar: 'المراجعة والحفظ', en: 'Review and save' },
  ];

  constructor() {
    super();
    this.watch(
      () => {
        const id = this.locationParent();
        return id &&
          (!this.organizationMode ||
            this.auth.user()?.marketplace_capabilities?.includes('owner_workspace'))
          ? this.api.boundary(id).pipe(
              map((boundary) => ({ id, boundary })),
              catchError(() => of(null)),
            )
          : of(null);
      },
      (result) => this.polygon.set(result),
    );
    this.watch(
      () =>
        forkJoin({
          types: this.api.references('property-types'),
          amenities: this.api.references('amenities'),
          countries: this.api.references('countries'),
          property: this.id
            ? (this.organizationMode
                ? this.api.managedProperty(this.id)
                : this.api.property(this.id)
              ).pipe(
                map((property) => {
                  if (this.organizationMode && property.organization_id !== this.organization)
                    throw new HttpErrorResponse({ status: 403 });
                  return property;
                }),
              )
            : of(null),
        }).pipe(
          switchMap((data) => {
            const syria = data.countries.find((country) => country.code === 'SY');
            if (!syria) throw new Error('Missing Syria catalog');
            return this.api
              .locations({ country_id: syria.id, type: 'governorate', per_page: 100 })
              .pipe(map((page) => ({ ...data, locationPage: page })));
          }),
        ),
      (result) => {
        this.types.set(result.types);
        this.amenities.set(result.amenities);
        this.locations.set(result.locationPage.data);
        this.locationOptions.set(result.locationPage.data);
        this.locationHasNext.set(Boolean(result.locationPage.links.next));
        if (result.property) this.restore(result.property);
      },
    );
    this.watch(
      () => {
        const id = this.typeId();
        return id ? this.api.attributes(id) : of([]);
      },
      (definitions) => {
        const previous = this.attributes.getRawValue();
        const saved = this.property()?.attributes ?? [];
        const wasDirty = this.attributes.dirty;
        for (const key of Object.keys(this.attributes.controls)) this.attributes.removeControl(key);
        this.definitions.set(definitions);
        for (const definition of definitions) {
          const key = String(definition.id);
          const value =
            previous[key] ??
            saved.find((attribute) => attribute.attribute_id === definition.id)?.value ??
            null;
          this.attributes.addControl(key, new FormControl(value, attributeValidator(definition)));
        }
        if (wasDirty) this.attributes.markAsDirty();
      },
    );
    this.watch(
      () => {
        const parent = this.locationParent();
        return parent
          ? this.api.locations({ parent_id: parent, per_page: 100, page: this.locationPage() })
          : of(null);
      },
      (options) => {
        if (options) {
          this.locationOptions.set(options.data);
          this.locationHasNext.set(Boolean(options.links.next));
        }
      },
    );
  }

  protected chooseType() {
    const next = this.form.controls.property_type_id.value;
    if (next === this.typeId()) return;
    if (
      Object.values(this.attributes.getRawValue()).some(
        (value) => value !== null && value !== '',
      ) &&
      !window.confirm(
        this.tr(
          'قد تُحذف المواصفات غير المتوافقة. هل تريد تغيير النوع؟',
          'Changing type may remove incompatible attributes. Continue?',
        ),
      )
    ) {
      this.form.controls.property_type_id.setValue(this.typeId());
      return;
    }
    this.typeId.set(next);
  }

  protected chooseLocation(event: Event) {
    const id = (event.target as HTMLSelectElement).value;
    const entry = this.locationOptions().find((option) => option.id === id);
    if (!entry || !this.isPropertyLocationSelectable(entry)) return;
    this.locationTrail.update((trail) => [...trail, entry]);
    this.form.controls.location_id.setValue(id);
    this.form.controls.location_id.markAsDirty();
    this.locationOptions.set([]);
    this.locationParent.set(id);
    this.locationPage.set(1);
  }

  protected pick(point: { latitude: number; longitude: number }) {
    if (Math.abs(point.latitude) > 90 || Math.abs(point.longitude) > 180) return;
    this.form.controls.private_latitude.setValue(point.latitude.toFixed(6));
    this.form.controls.private_longitude.setValue(point.longitude.toFixed(6));
    this.form.markAsDirty();
  }

  protected resetLocation() {
    this.locationParent.set('');
    this.locationTrail.set([]);
    this.locationOptions.set(this.locations());
    this.locationPage.set(1);
    this.locationHasNext.set(false);
    this.form.controls.location_id.setValue('');
    this.form.controls.location_id.markAsDirty();
  }

  protected changeLocationPage(delta: number) {
    this.locationPage.update((page) => Math.max(1, Math.min(10000, page + delta)));
  }

  protected locationLevel() {
    const type = this.locationOptions()[0]?.location_type;
    return type ? locationLevelLabel(type, this.locale.current()) : this.tr('الموقع', 'Location');
  }

  protected isPropertyLocationSelectable(location: Location) {
    return location.location_type === 'city' || location.location_type === 'district' || location.location_type==="governorate";
  }

  protected toggleAmenity(id: number, event: Event) {
    const control = this.form.controls.amenity_ids;
    const checked = (event.target as HTMLInputElement).checked;
    control.setValue(
      checked ? [...control.value, id] : control.value.filter((value) => value !== id),
    );
    control.markAsDirty();
  }

  protected selectedType() {
    return this.types().find((type) => type.id === this.typeId());
  }

  protected dirty() {
    return this.form.dirty || this.attributes.dirty;
  }

  protected save() {
    this.form.markAllAsTouched();
    this.attributes.markAllAsTouched();
    const raw = this.form.getRawValue();
    if (
      this.loading() ||
      (this.organizationMode && this.organization !== this.auth.context()?.organization.id)
    )
      return;
    if (this.organizationMode && !this.organization) return;
    if (this.outsideBoundary()) {
      this.step.set(1);
      this.error.set('invalid');
      return;
    }
    if (this.form.invalid || this.attributes.invalid || !raw.property_type_id) {
      this.step.set(
        !raw.property_type_id
          ? 0
          : !raw.location_id ||
              this.form.controls.private_latitude.invalid ||
              this.form.controls.private_longitude.invalid ||
              this.form.controls.private_address.invalid
            ? 1
            : 2,
      );
      this.error.set('invalid');
      return;
    }
    const existing = this.property();
    if (
      existing &&
      raw.availability_status !== existing.availability_status &&
      !window.confirm(
        this.tr(
          'قد يغلق تغيير الإتاحة الإعلانات المرتبطة. هل تريد المتابعة؟',
          'Changing availability can close associated listings. Continue?',
        ),
      )
    )
      return;
    const { amenity_ids, ...fields } = raw;
    const body: Partial<PropertyInput> = {
      ...fields,
      property_type_id: raw.property_type_id,
      net_area: raw.net_area || null,
      private_address: raw.private_address || null,
      private_latitude: raw.private_latitude || null,
      private_longitude: raw.private_longitude || null,
    };
    if (existing) {
      for (const key of Object.keys(body) as (keyof typeof fields)[]) {
        if (!this.form.controls[key].dirty && body[key] === existing[key]) delete body[key];
      }
    }
    if (!existing || this.form.controls.amenity_ids.dirty) body.amenity_ids = amenity_ids;
    if (!existing || this.attributes.dirty || raw.property_type_id !== existing.property_type_id) {
      body.attributes = Object.entries(this.attributes.getRawValue()).flatMap(([key, value]) =>
        value === null || value === '' || (Array.isArray(value) && !value.length)
          ? []
          : [{ attribute_id: Number(key), value }],
      );
    }
    this.mutate(
      this.api.saveProperty(
        this.organization && !existing ? { ...body, organization_id: this.organization } : body,
        this.id ?? undefined,
      ),
      (result) => {
        this.form.markAsPristine();
        this.attributes.markAsPristine();
        if (this.organization) {
          if (existing) {
            this.restore(result);
            this.step.set(1);
          } else {
            void this.router.navigate(['/account/organization/properties', result.id, 'edit'], {
              queryParams: { location: true },
            });
          }
          return;
        }
        void this.router.navigate([
          '/account/owner/properties',
          result.id,
          ...(existing ? [] : ['media']),
        ]);
      },
    );
  }

  private restore(property: ManagedProperty | Property) {
    this.property.set(property);
    this.form.reset({
      ...property,
      net_area: property.net_area ?? '',
      private_address: property.private_address ?? '',
      private_latitude: property.private_latitude ?? '',
      private_longitude: property.private_longitude ?? '',
    });
    const trail =
      'location_trail' in property
        ? property.location_trail.filter((location) => location.location_type !== 'country')
        : [];

    this.locationTrail.set(trail);
    this.locationOptions.set([]);
    this.locationParent.set(property.location_id);
    this.typeId.set(property.property_type_id);
  }
}

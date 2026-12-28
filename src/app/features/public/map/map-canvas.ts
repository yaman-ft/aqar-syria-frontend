import { DOCUMENT } from '@angular/common';
import {
  afterNextRender,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  isDevMode,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { GeoJsonObject } from 'geojson';
import type { LayerGroup, Map as LeafletMap } from 'leaflet';
import { Locale } from '../../../core/locale';
import type { Bounds } from '../market.models';

export interface MapPin {
  id: number;
  latitude: number;
  longitude: number;
  label: string;
}
const limits = { south: 28, north: 41, west: 31, east: 47 };
const syriaCenter: [number, number] = [35, 38.3];

@Component({
  selector: 'app-map-canvas',
  templateUrl: './map-canvas.html',
  styleUrl: './map-canvas.css',
})
export class MapCanvas {
  readonly pins = input.required<readonly MapPin[]>();
  readonly selectedId = input<number | null>(null);
  readonly initialCenter = input<readonly [number, number] | null>(null);
  readonly boundary = input<GeoJsonObject | null>(null);
  readonly focusRegion = input<string | null>(null);
  readonly viewport = output<Bounds>();
  readonly selected = output<number>();
  readonly grouped = output<number[]>();
  readonly picked = output<{ latitude: number; longitude: number }>();
  readonly failed = output<void>();
  protected readonly locale = inject(Locale);
  protected readonly ready = signal(false);
  protected readonly unavailable = signal(false);
  protected readonly noTiles = signal(false);
  private readonly document = inject(DOCUMENT);
  private readonly destroy = inject(DestroyRef);
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('canvas');
  private readonly library = signal<typeof import('leaflet') | null>(null);
  private readonly zoomLevel = signal(7);
  private map?: LeafletMap;
  private markers?: LayerGroup;
  private framedRegion = '';

  constructor() {
    afterNextRender(() => {
      void this.mount();
    });
    effect((onCleanup) => {
      const library = this.library();
      const geometry = this.boundary();
      const map = this.map;
      if (!library || !geometry || !map) return;
      const outline = library
        .geoJSON(geometry, { interactive: false, style: { color: '#0f766e', fillOpacity: 0.07 } })
        .addTo(map);
      if (outline.getBounds().isValid())
        map.fitBounds(outline.getBounds(), { padding: [20, 20], maxZoom: 12, animate: false });
      onCleanup(() => outline.remove());
    });
    effect(() => {
      const center = this.initialCenter();
      if (this.library() && center)
        this.map?.setView([center[0], center[1]], 11, { animate: false });
    });
    effect(() => this.draw(this.library(), this.pins(), this.selectedId(), this.zoomLevel()));
    effect(() => {
      const region = this.focusRegion();
      if (region === '') this.framedRegion = '';
      if (!region || this.framedRegion === region || !this.library() || !this.pins().length) return;
      this.framedRegion = region;
      this.fit(11);
    });
  }

  protected zoom(delta: number) {
    if (this.map) this.map.setZoom(this.map.getZoom() + delta);
  }
  protected reset() {
    if (!this.map) return;
    const center = this.initialCenter();
    this.map.setView(
      center ? [center[0], center[1]] : syriaCenter,
      center ? 11 : this.map.getSize().x < 480 ? 6 : 7,
    );
  }
  protected fit(maxZoom = 14) {
    const map = this.map;
    const library = this.library();
    if (!map || !library || !this.pins().length) return;
    map.fitBounds(library.latLngBounds(this.pins().map((pin) => [pin.latitude, pin.longitude])), {
      padding: [48, 48],
      maxZoom,
      animate: false,
    });
  }

  private draw(
    library: typeof import('leaflet') | null,
    pins: readonly MapPin[],
    active: number | null,
    zoom: number,
  ) {
    const map = this.map;
    const layer = this.markers;
    if (!map || !layer || !library) return;
    layer.clearLayers();
    const groups = clusterPins(pins, (pin) => map.project([pin.latitude, pin.longitude], zoom));
    for (const group of groups) {
      const pin = group[0];
      const isCluster = group.length > 1;
      const label = this.document.createElement('span');
      label.className = 'aq-map-price';
      if (group.some((item) => item.id === active)) label.classList.add('aq-map-selected');
      if (isCluster) label.classList.add('aq-map-cluster');
      label.textContent = isCluster ? String(group.length) : pin.label;
      const location = group.reduce(
        ([lat, lng], point) => [
          lat + point.latitude / group.length,
          lng + point.longitude / group.length,
        ],
        [0, 0],
      );
      const marker = library
        .marker([location[0], location[1]], {
          title: isCluster ? `${this.locale.t('cluster')} (${group.length})` : pin.label,
          icon: library.divIcon({ className: 'aq-map-marker', html: label, iconAnchor: [0, 15] }),
          zIndexOffset: group.some((item) => item.id === active) ? 250 : 0,
        })
        .addTo(layer);
      marker.on('click', () => {
        if (!isCluster) {
          this.selected.emit(pin.id);
          this.panIfNeeded(pin);
        } else {
          const bounds = library.latLngBounds(group.map((item) => [item.latitude, item.longitude]));
          if (!bounds.getNorthEast().equals(bounds.getSouthWest()) && zoom < 16) {
            map.fitBounds(bounds, { padding: [56, 56], maxZoom: Math.min(16, zoom + 3) });
          } else this.grouped.emit(group.map((item) => item.id));
        }
      });
    }
  }

  private panIfNeeded(pin: MapPin) {
    this.map?.panInside([pin.latitude, pin.longitude], { padding: [24, 24] });
  }

  private async mount() {
    let resizing: ResizeObserver | undefined;
    this.destroy.onDestroy(() => {
      resizing?.disconnect();
      this.markers?.clearLayers();
      this.map?.remove();
    });
    try {
      const leaflet = await import('leaflet/dist/leaflet-src.esm.js');
      if (this.destroy.destroyed) return;
      const node = this.host().nativeElement;
      const map = leaflet
        .map(node, {
          minZoom: 6,
          maxZoom: 18,
          maxBounds: leaflet.latLngBounds([limits.south, limits.west], [limits.north, limits.east]),
          maxBoundsViscosity: 1,
          zoomControl: false,
          scrollWheelZoom: false,
        })
        .setView(syriaCenter, node.clientWidth < 480 ? 6 : 7);
      const center = this.initialCenter();
      if (center) {
        const [latitude, longitude] = center;
        map.setView([latitude, longitude], 11);
      }
      this.map = map;
      map.on('click', (event) =>
        this.picked.emit({ latitude: event.latlng.lat, longitude: event.latlng.lng }),
      );
      this.markers = leaflet.layerGroup().addTo(map);
      const provider = this.document.querySelector<HTMLMetaElement>(
        'meta[name="marketplace-tile-url"]',
      )?.content;
      const url = provider || (isDevMode() ? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png' : '');
      const attribution =
        this.document.querySelector<HTMLMetaElement>('meta[name="marketplace-tile-attribution"]')
          ?.content ||
        (provider
          ? ''
          : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors');
      if (url.startsWith('https://') && attribution) {
        const tiles = leaflet.tileLayer(url, {
          attribution,
          maxZoom: 18,
          keepBuffer: 0,
          updateWhenIdle: true,
        });
        tiles.on('tileerror', () => this.noTiles.set(true));
        tiles.on('load', () =>
          this.noTiles.set(
            Boolean(
              tiles.getContainer()?.querySelector('img.leaflet-tile:not(.leaflet-tile-loaded)'),
            ),
          ),
        );
        tiles.addTo(map);
      } else this.noTiles.set(true);

      const report = () => {
        const bounds = map.getBounds();
        this.zoomLevel.set(map.getZoom());
        this.viewport.emit({
          north: Math.min(limits.north, bounds.getNorth()),
          south: Math.max(limits.south, bounds.getSouth()),
          east: Math.min(limits.east, bounds.getEast()),
          west: Math.max(limits.west, bounds.getWest()),
        });
      };
      map.on('moveend', report);
      resizing = new ResizeObserver(() => map.invalidateSize({ debounceMoveend: true }));
      resizing.observe(node);
      this.ready.set(true);
      this.library.set(leaflet);
      report();
    } catch {
      if (!this.destroy.destroyed) {
        this.unavailable.set(true);
        this.failed.emit();
      }
    }
  }
}

export function clusterPins(
  pins: readonly MapPin[],
  project: (pin: MapPin) => { x: number; y: number },
) {
  const groups = new Map<string, MapPin[]>();
  for (const pin of pins) {
    const point = project(pin);
    const key = `${Math.floor(point.x / 72)}:${Math.floor(point.y / 72)}`;
    const group = groups.get(key);
    if (group) group.push(pin);
    else groups.set(key, [pin]);
  }
  return [...groups.values()];
}

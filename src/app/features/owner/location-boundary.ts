import type { MultiPolygon, Polygon, Position } from 'geojson';

export type RegionBoundary = Polygon | MultiPolygon;

function inRing(ring: Position[], x: number, y: number) {
  let inside = false;
  for (let index = 1; index < ring.length; index++) {
    const [ax, ay] = ring[index];
    const [bx, by] = ring[index - 1];
    if (
      Math.abs((x - ax) * (by - ay) - (y - ay) * (bx - ax)) < 1e-12 &&
      x >= Math.min(ax, bx) &&
      x <= Math.max(ax, bx) &&
      y >= Math.min(ay, by) &&
      y <= Math.max(ay, by)
    )
      return true;
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

export function containsPoint(boundary: RegionBoundary, longitude: number, latitude: number) {
  const polygons = boundary.type === 'Polygon' ? [boundary.coordinates] : boundary.coordinates;
  return polygons.some(
    ([outer, ...holes]) =>
      inRing(outer, longitude, latitude) &&
      !holes.some((hole) => inRing(hole, longitude, latitude)),
  );
}

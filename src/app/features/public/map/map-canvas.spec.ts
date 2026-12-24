import { clusterPins, MapPin } from './map-canvas';

describe('Map price marker clustering', () => {
  const pins: MapPin[] = [
    { id: 1, latitude: 33.51, longitude: 36.28, label: '100 SYP' },
    { id: 2, latitude: 33.51, longitude: 36.28, label: '200 SYP' },
    { id: 3, latitude: 34.73, longitude: 36.72, label: '300 SYP' },
  ];

  it('groups nearby pins without losing individual listings', () => {
    const groups = clusterPins(pins, (pin) => ({ x: pin.id === 3 ? 130 : 42, y: 24 }));
    expect(groups.map((group) => group.map((pin) => pin.id))).toEqual([[1, 2], [3]]);
  });

  it('uses the current projection so pins can separate after zooming', () => {
    const groups = clusterPins(pins, (pin) => ({ x: pin.id * 150, y: 24 }));
    expect(groups.map((group) => group.length)).toEqual([1, 1, 1]);
  });
});

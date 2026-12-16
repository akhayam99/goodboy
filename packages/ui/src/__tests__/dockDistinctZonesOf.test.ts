import { describe, expect, it } from 'vitest';
import { dockDistinctZonesOf } from '../dockDistinctZonesOf';
import type { DockDropZone } from '../dockDropZonesOf';

type ZoneParams = {
  readonly id: string;
  readonly column: string;
};

const zoneOf = ({ id, column }: ZoneParams): DockDropZone => ({
  id,
  target: { at: 'bottom', index: 0 },
  paneKey: null,
  placement: 'below',
  scope: 'panel',
  layer: 1,
  rect: { x: 0, y: 0, width: 10, height: 10 },
  slot: null,
  label: 'Place below',
  layout: { columns: [[column]], groups: {}, bottom: undefined },
  swap: null,
});

const idsOf = (zones: ReadonlyArray<DockDropZone>): ReadonlyArray<string> =>
  zones.map((zone) => zone.id);

describe('the zones that make a distinct layout', () => {
  it('keeps one zone for each layout it would make', () => {
    const zones = [
      zoneOf({ id: 'a', column: 'x' }),
      zoneOf({ id: 'b', column: 'x' }),
      zoneOf({ id: 'c', column: 'y' }),
    ];

    expect(idsOf(dockDistinctZonesOf({ zones, keepId: null }))).toEqual(['a', 'c']);
  });

  it('keeps the zone that is chosen even when its layout repeats', () => {
    const zones = [zoneOf({ id: 'a', column: 'x' }), zoneOf({ id: 'b', column: 'x' })];

    expect(idsOf(dockDistinctZonesOf({ zones, keepId: 'b' }))).toEqual(['a', 'b']);
  });
});

import { describe, expect, it } from 'vitest';
import { dockFootZonesOf, type DockFoot } from '../dockFootZonesOf';
import type { DockZoneShared } from '../dockDropZonesOf';

const PAGE = { x: 0, y: 0, width: 800, height: 700 };

const shared = (overrides: Partial<DockZoneShared> = {}): DockZoneShared => ({
  dragKey: 'terminal',
  unit: 'panel',
  columns: [['terminal'], ['browser']],
  groups: {},
  bottom: [],
  canDrop: () => true,
  ...overrides,
});

const EMPTY: DockFoot = { page: PAGE, region: null, cells: [], height: 280, stageCells: 1 };

const REGION = { x: 0, y: 420, width: 800, height: 280 };

const ONE: DockFoot = {
  page: PAGE,
  region: REGION,
  cells: [{ key: 'browser', rect: REGION }],
  height: 280,
  stageCells: 1,
};

const TWO: DockFoot = {
  page: PAGE,
  region: REGION,
  cells: [
    { key: 'browser', rect: { ...REGION, width: 400 } },
    { key: 'ask', rect: { ...REGION, x: 400, width: 400 } },
  ],
  height: 280,
  stageCells: 1,
};

const targetsOf = (zones: ReturnType<typeof dockFootZonesOf>) => zones.map((zone) => zone.target);

describe('the page foot as a drop target', () => {
  it('offers one landing at the foot band when no tool sits there yet', () => {
    const zones = dockFootZonesOf({ shared: shared(), foot: EMPTY, hasDock: true });

    expect(targetsOf(zones)).toEqual([{ at: 'bottom', index: 0 }]);
    expect(zones[0]?.slot?.y).toBeGreaterThan(PAGE.height / 2);
  });

  it('draws a bar as long as the stage when two sessions are on it, and none with one', () => {
    const several = dockFootZonesOf({
      shared: shared(),
      foot: { ...EMPTY, stageCells: 2 },
      hasDock: true,
    });
    const single = dockFootZonesOf({ shared: shared(), foot: EMPTY, hasDock: true });

    expect(several[0]?.bar?.width).toBe(PAGE.width - 24);
    expect(several[0]?.bar?.height).toBe(3);
    expect(single[0]?.bar ?? null).toBeNull();
  });

  it('offers none when the page is too short to share', () => {
    const short: DockFoot = { ...EMPTY, page: { ...PAGE, height: 300 } };

    expect(dockFootZonesOf({ shared: shared(), foot: short, hasDock: true })).toEqual([]);
  });

  it('splits a region with one tool in two halves, before and after', () => {
    const zones = dockFootZonesOf({ shared: shared(), foot: ONE, hasDock: true });

    expect(targetsOf(zones)).toEqual([
      { at: 'bottom', index: 0 },
      { at: 'bottom', index: 1 },
    ]);
  });

  it('swaps with a cell when the region is already full', () => {
    const zones = dockFootZonesOf({
      shared: shared({ bottom: ['browser', 'ask'] }),
      foot: TWO,
      hasDock: true,
    });

    expect(targetsOf(zones)).toEqual([
      { at: 'swap', key: 'browser' },
      { at: 'swap', key: 'ask' },
    ]);
  });

  it('lets a tool from the foot go back to an empty dock', () => {
    const zones = dockFootZonesOf({
      shared: shared({ bottom: ['terminal'], columns: [] }),
      foot: { ...ONE, cells: [{ key: 'terminal', rect: REGION }] },
      hasDock: false,
    });

    expect(targetsOf(zones)).toContainEqual({ at: 'page' });
  });
});

import { describe, expect, it } from 'vitest';
import { dockDropZonesOf, type DockDropZone, type DockRect } from '../dockDropZonesOf';
import type { DockGroups } from '../dockLayoutAfterMove';
import type { DockMoveUnit } from '../dockMoveTarget';
import { dockZoneAt } from '../dockZoneAt';

type Columns = ReadonlyArray<ReadonlyArray<string>>;

type ZonesParams = {
  readonly columns: Columns;
  readonly groups?: DockGroups;
  readonly dragKey: string;
  readonly unit?: DockMoveUnit;
};

const DOCK: DockRect = { x: 0, y: 0, width: 1212, height: 600 };

const PANES = [
  { key: 'terminal', rect: { x: 0, y: 0, width: 400, height: 600 } },
  { key: 'browser', rect: { x: 412, y: 0, width: 400, height: 600 } },
  { key: 'monitoring', rect: { x: 824, y: 0, width: 388, height: 600 } },
];

const zonesOf = ({ columns, groups = {}, dragKey, unit = 'cell' }: ZonesParams) =>
  dockDropZonesOf({
    dragKey,
    unit,
    columns,
    groups,
    panes: PANES.filter((pane) => columns.flat().includes(pane.key)),
    dock: DOCK,
    canDrop: () => true,
  });

const idsOf = (zones: ReadonlyArray<DockDropZone>): ReadonlyArray<string> =>
  zones.map((zone) => zone.id);

const THREE: Columns = [['terminal'], ['browser'], ['monitoring']];

describe('the landings offered while a panel is dragged', () => {
  it('offers a landing only when the move changes the layout', () => {
    const zones = zonesOf({ columns: THREE, dragKey: 'browser' });

    expect(idsOf(zones)).toEqual([
      'dock-left',
      'merge:terminal',
      'above:terminal',
      'below:terminal',
      'merge:monitoring',
      'above:monitoring',
      'below:monitoring',
      'dock-right',
    ]);
  });

  it('offers no landing on the side the panel is already on', () => {
    const zones = zonesOf({ columns: THREE, dragKey: 'terminal' });

    expect(idsOf(zones)).not.toContain('dock-left');
    expect(idsOf(zones)).toContain('dock-right');
  });

  it('offers nothing on the own cell of a single panel', () => {
    const zones = zonesOf({ columns: THREE, dragKey: 'browser' });

    expect(zones.some((zone) => zone.paneKey === 'browser')).toBe(false);
  });

  it('offers tearing a tab out of a cell with tabs, on the cell itself', () => {
    const zones = zonesOf({
      columns: [['terminal'], ['browser']],
      groups: { browser: ['browser', 'scripts'] },
      dragKey: 'scripts',
      unit: 'panel',
    });

    expect(idsOf(zones)).toEqual(expect.arrayContaining(['below:browser', 'merge:terminal']));
    expect(zones.some((zone) => zone.id === 'merge:browser')).toBe(false);
  });

  it('offers no sideways band on a tab torn out of a cell that fills the dock edge', () => {
    const zones = dockDropZonesOf({
      dragKey: 'scripts',
      unit: 'panel',
      columns: [['terminal'], ['browser']],
      groups: { browser: ['browser', 'scripts'] },
      panes: PANES.slice(0, 2),
      dock: { x: 0, y: 0, width: 812, height: 600 },
      canDrop: () => true,
    });

    expect(idsOf(zones)).toContain('dock-right');
    expect(idsOf(zones)).not.toContain('right:browser');
  });

  it('offers a sideways card on the own cell of a tab when it sits in a middle column', () => {
    const zones = zonesOf({
      columns: THREE,
      groups: { browser: ['browser', 'scripts'] },
      dragKey: 'scripts',
      unit: 'panel',
    });

    expect(idsOf(zones)).toEqual(expect.arrayContaining(['left:browser', 'right:browser']));
  });

  it('merges a panel into a cell and swaps it with the Option key', () => {
    const merge = zonesOf({ columns: THREE, dragKey: 'terminal' }).find(
      (zone) => zone.id === 'merge:monitoring',
    );

    expect(merge?.layout).toEqual({
      columns: [['browser'], ['monitoring']],
      groups: { monitoring: ['monitoring', 'terminal'] },
    });
    expect(merge?.swap?.columns).toEqual([['monitoring'], ['browser'], ['terminal']]);
  });

  it('names every card with one of the four fixed words', () => {
    const labels = new Set(
      zonesOf({ columns: THREE, dragKey: 'browser' }).map((zone) => zone.label),
    );

    expect([...labels].sort()).toEqual([
      'Merge',
      'Place above',
      'Place below',
      'Place left',
      'Place right',
    ]);
  });

  it('drops a card whose layout does not fit', () => {
    const zones = dockDropZonesOf({
      dragKey: 'browser',
      unit: 'cell',
      columns: THREE,
      groups: {},
      panes: PANES,
      dock: DOCK,
      canDrop: ({ columns }) => columns.length >= 3,
    });

    expect(idsOf(zones).every((id) => !id.startsWith('merge:'))).toBe(true);
  });
});

describe('the zones for a rail button or a card that is not open yet', () => {
  it('uses the same five zones on a panel', () => {
    const zones = dockDropZonesOf({
      dragKey: 'scripts',
      unit: 'cell',
      columns: [['terminal'], ['browser']],
      groups: {},
      panes: PANES.slice(0, 2),
      dock: { x: 0, y: 0, width: 812, height: 600 },
      canDrop: () => true,
      isIncoming: true,
    });
    const onBrowser = zones.filter((zone) => zone.paneKey === 'browser').map((zone) => zone.id);

    expect(onBrowser).toEqual(
      expect.arrayContaining(['left:browser', 'merge:browser', 'above:browser', 'below:browser']),
    );
  });
});

describe('the hit areas of a panel', () => {
  const pointsOf = (): ReadonlyArray<readonly [number, number]> =>
    Array.from({ length: 60 }, (_, row) => row * 10 + 5).flatMap((y) =>
      Array.from({ length: 36 }, (_, column) => 424 + column * 10).map((x) => [x, y] as const),
    );

  it('leave no gap across a panel where every card is offered', () => {
    const zones = zonesOf({ columns: THREE, dragKey: 'terminal' });

    const gaps = pointsOf().filter(([x, y]) => dockZoneAt({ zones, x, y }) === null);

    expect(gaps).toEqual([]);
  });

  it('makes the head and the centre a tab, and each edge band a split', () => {
    const zones = zonesOf({ columns: THREE, dragKey: 'monitoring' });

    expect(dockZoneAt({ zones, x: 200, y: 20 })?.id).toBe('merge:terminal');
    expect(dockZoneAt({ zones, x: 200, y: 300 })?.id).toBe('merge:terminal');
    expect(dockZoneAt({ zones, x: 200, y: 90 })?.id).toBe('above:terminal');
    expect(dockZoneAt({ zones, x: 200, y: 590 })?.id).toBe('below:terminal');
    expect(dockZoneAt({ zones, x: 380, y: 300 })?.id).toBe('right:terminal');
  });

  it('keeps the head a tab even over the corner of a side band', () => {
    const zones = zonesOf({ columns: THREE, dragKey: 'monitoring' });

    expect(dockZoneAt({ zones, x: 380, y: 20 })?.id).toBe('merge:terminal');
  });

  it('sizes each edge band at a quarter of the side, between 56 and 160 px', () => {
    const zones = zonesOf({ columns: THREE, dragKey: 'monitoring' });
    const above = zones.find((zone) => zone.id === 'above:terminal');
    const right = zones.find((zone) => zone.id === 'right:terminal');

    expect(above?.layout.columns).toEqual([['monitoring', 'terminal'], ['browser']]);
    expect(above?.label).toBe('Place above');
    expect(above?.rect).toEqual({ x: 100, y: 40, width: 200, height: 140 });
    expect(right?.rect).toEqual({ x: 300, y: 40, width: 100, height: 560 });
  });

  it('offers no card above where the layout cannot hold the stack', () => {
    const zones = dockDropZonesOf({
      dragKey: 'monitoring',
      unit: 'cell',
      columns: THREE,
      groups: {},
      panes: PANES,
      dock: DOCK,
      canDrop: ({ columns }) => columns.every((column) => column.length === 1),
    });

    expect(idsOf(zones).some((id) => id.startsWith('above:'))).toBe(false);
  });

  it('turns the right edge into a stack under the last cell when a column would not fit', () => {
    const zones = dockDropZonesOf({
      dragKey: 'terminal',
      unit: 'cell',
      columns: [['terminal'], ['browser']],
      groups: {},
      panes: PANES.slice(0, 2),
      dock: DOCK,
      canDrop: ({ columns }) => columns.length === 1,
    });
    const edge = dockZoneAt({ zones, x: 1200, y: 300 });

    expect(edge?.id).toBe('dock-right');
    expect(edge?.layout.columns).toEqual([['browser', 'terminal']]);
  });

  it('give the dock edge a landing that wins over the panel under it', () => {
    const zones = zonesOf({ columns: THREE, dragKey: 'browser' });

    expect(dockZoneAt({ zones, x: 10, y: 300 })?.id).toBe('dock-left');
    expect(dockZoneAt({ zones, x: 1200, y: 300 })?.id).toBe('dock-right');
  });
});

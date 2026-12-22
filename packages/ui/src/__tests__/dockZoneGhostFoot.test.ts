import { describe, expect, it } from 'vitest';
import type { CanDropParams, DockDropZone, DockRect } from '../dockDropZonesOf';
import { dockDropZonesOf } from '../dockDropZonesOf';
import type { DockGridColumnBox } from '../dockGridColumnBox';
import { dockGhostOf, type DockGhostPlace } from '../dockGhostOf';
import { dockFootZonesOf, type DockFoot } from '../dockFootZonesOf';
import type { DockPress } from '../dockPressOf';
import { dockRoomsOf } from '../dockRoomsOf';
import { dockZoneGhostOf } from '../dockZoneGhostOf';

const DOCK = { x: 612, y: 0, width: 812, height: 800 };
const PAGE = { x: 0, y: 0, width: 1000, height: 800 };
const COLUMN = 400;
const FOOT_GAP = 16;

const boxesOf = ({ columns, groups }: CanDropParams): ReadonlyArray<DockGridColumnBox> | null =>
  columns.length === 0
    ? null
    : columns.map((column) => ({
        width: COLUMN,
        dragMax: 600,
        panes: column.map((key) => ({ key, weight: 1, tabs: groups[key] ?? [key] })),
      }));

type PressParams = {
  readonly key: string;
  readonly panes: ReadonlyArray<{ readonly key: string; readonly rect: DockRect }>;
  readonly zones: ReadonlyArray<DockDropZone>;
};

const pressOf = ({ key, panes, zones }: PressParams): DockPress => ({
  key,
  unit: 'panel',
  pointerId: 1,
  startX: 0,
  startY: 0,
  isActive: true,
  zones,
  names: {},
  dock: DOCK,
  panes,
  title: key,
  isKeyboard: false,
  intake: null,
});

const stackPanes = [
  { key: 'terminal', rect: { x: 1012, y: 0, width: COLUMN, height: 394 } },
  { key: 'monitoring', rect: { x: 1012, y: 406, width: COLUMN, height: 394 } },
];

const emptyFoot: DockFoot = {
  page: PAGE,
  region: null,
  cells: [],
  height: 280,
  stageCells: 1,
};

const footZoneOf = ({
  zones,
  id,
}: {
  readonly zones: ReadonlyArray<DockDropZone>;
  readonly id: string;
}): DockDropZone => {
  const zone = zones.find((candidate) => candidate.id === id);
  if (zone === undefined) {
    throw new Error(`zone ${id} exists`);
  }
  return zone;
};

const placeOf = ({
  places,
  key,
}: {
  readonly places: ReadonlyArray<DockGhostPlace> | undefined;
  readonly key: string;
}): DockRect => {
  const place = places?.find((candidate) => candidate.key === key);
  if (place === undefined) {
    throw new Error(`place of ${key} exists`);
  }
  return place.rect;
};

describe('the ghost of a foot target', () => {
  it('stack to foot: the kept pane takes the column and the lifted pane takes the foot slot', () => {
    const shared = {
      dragKey: 'monitoring',
      unit: 'panel' as const,
      columns: [['terminal', 'monitoring']],
      groups: {},
      bottom: [],
      canDrop: () => true,
    };
    const zone = footZoneOf({
      zones: dockFootZonesOf({ shared, foot: emptyFoot, hasDock: true }),
      id: 'foot:0',
    });
    const press = pressOf({ key: 'monitoring', panes: stackPanes, zones: [zone] });

    const ghost = dockZoneGhostOf({ press, zone, isSwap: false, boxesOf, grid: null, bottom: [] });

    const after = dockGhostOf({
      boxes: boxesOf(zone.layout) ?? [],
      dock: DOCK,
      key: 'monitoring',
      groups: {},
    });
    expect(placeOf({ places: ghost?.places, key: 'terminal' })).toEqual(
      placeOf({ places: after.places, key: 'terminal' }),
    );
    expect(placeOf({ places: ghost?.places, key: 'terminal' }).height).toBe(DOCK.height);
    expect(placeOf({ places: ghost?.places, key: 'monitoring' })).toEqual(zone.slot);
    expect(ghost?.rect).toEqual(zone.slot);
    expect(
      dockRoomsOf({ panes: stackPanes, places: ghost?.places ?? [] }).map((r) => r.id),
    ).toEqual(['terminal', 'monitoring']);
  });

  it('two columns to foot: the column left behind slides to the right edge of the dock', () => {
    const panes = [
      { key: 'terminal', rect: { x: 600, y: 0, width: COLUMN, height: 800 } },
      { key: 'monitoring', rect: { x: 1012, y: 0, width: COLUMN, height: 800 } },
    ];
    const shared = {
      dragKey: 'monitoring',
      unit: 'panel' as const,
      columns: [['terminal'], ['monitoring']],
      groups: {},
      bottom: [],
      canDrop: () => true,
    };
    const zone = footZoneOf({
      zones: dockFootZonesOf({ shared, foot: emptyFoot, hasDock: true }),
      id: 'foot:0',
    });
    const press = pressOf({ key: 'monitoring', panes, zones: [zone] });

    const ghost = dockZoneGhostOf({ press, zone, isSwap: false, boxesOf, grid: null, bottom: [] });

    expect(placeOf({ places: ghost?.places, key: 'terminal' })).toEqual({
      x: DOCK.x + DOCK.width - COLUMN,
      y: 0,
      width: COLUMN,
      height: DOCK.height,
    });
    expect(placeOf({ places: ghost?.places, key: 'monitoring' })).toEqual(zone.slot);
  });

  it('foot to dock: the lifted foot cell travels from its own place to the dock slot', () => {
    const footCell = { key: 'monitoring', rect: { x: 0, y: 520, width: 1000, height: 280 } };
    const panes = [
      { key: 'terminal', rect: { x: 1012, y: 0, width: COLUMN, height: 800 } },
      footCell,
    ];
    const zones = dockDropZonesOf({
      dragKey: 'monitoring',
      unit: 'panel',
      columns: [['terminal']],
      groups: {},
      bottom: ['monitoring'],
      panes: [panes[0] ?? footCell],
      dock: DOCK,
      canDrop: () => true,
    });
    const zone = zones.find((candidate) => candidate.placement === 'left');
    if (zone === undefined) {
      throw new Error('a left zone exists');
    }
    const press = pressOf({ key: 'monitoring', panes, zones });

    const ghost = dockZoneGhostOf({
      press,
      zone,
      isSwap: false,
      boxesOf,
      grid: null,
      bottom: ['monitoring'],
    });

    const rooms = dockRoomsOf({ panes, places: ghost?.places ?? [] });
    const lifted = rooms.find((room) => room.id === 'monitoring');
    expect(lifted?.from).toEqual(footCell.rect);
    expect(lifted?.to.height).toBe(DOCK.height);
    expect(lifted?.to.width).toBe(COLUMN);
  });

  it('foot to a half of the foot: both cells swap halves, the lifted one lands in its half', () => {
    const left = { x: 0, y: 520, width: 492, height: 280 };
    const right = { x: 508, y: 520, width: 492, height: 280 };
    const panes = [
      { key: 'terminal', rect: left },
      { key: 'monitoring', rect: right },
    ];
    const foot: DockFoot = {
      page: PAGE,
      region: { x: 0, y: 520, width: 1000, height: 280 },
      cells: panes,
      height: 280,
      stageCells: 1,
    };
    const shared = {
      dragKey: 'terminal',
      unit: 'panel' as const,
      columns: [],
      groups: {},
      bottom: ['terminal', 'monitoring'],
      canDrop: () => true,
    };
    const zone = footZoneOf({
      zones: dockFootZonesOf({ shared, foot, hasDock: false }),
      id: 'foot:1',
    });
    const press = pressOf({ key: 'terminal', panes, zones: [zone] });

    const ghost = dockZoneGhostOf({
      press,
      zone,
      isSwap: false,
      boxesOf,
      grid: null,
      bottom: ['terminal', 'monitoring'],
    });

    expect(placeOf({ places: ghost?.places, key: 'terminal' })).toEqual(right);
    expect(placeOf({ places: ghost?.places, key: 'monitoring' })).toEqual(left);
    expect(right.x - (left.x + left.width)).toBe(FOOT_GAP);
  });
});

// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { CanDropParams, DockDropZone, DockRect } from '../dockDropZonesOf';
import { dockDropZonesOf } from '../dockDropZonesOf';
import { dockFootZonesOf, type DockFoot } from '../dockFootZonesOf';
import { dockFrameProbe } from '../dockFrameProbe';
import type { DockGridColumnBox } from '../dockGridColumnBox';
import type { DockPress } from '../dockPressOf';
import { dockZoneGhostOf } from '../dockZoneGhostOf';
import { DOCK_LIVE_PAGE_ID } from '../dockLiveFramesOf';
import { shellFrameOf } from '../shellFrameOf';

const AREA = { x: 232, y: 0, width: 1200, height: 900 };
const COLUMN = 576;
const GUTTER = 12;
const FOOT_GAP = 16;
const FOOT = 280;
const TOLERANCE_PX = 1;
const DOCK_RECT = { x: AREA.x + AREA.width - COLUMN, y: 0, width: COLUMN, height: AREA.height };
const NO_RECT = { x: 0, y: 0, width: 0, height: 0 };

type Pane = {
  readonly key: string;
  readonly rect: DockRect;
};

type KeysParams = {
  readonly keys: ReadonlyArray<string>;
};

const boxOf = ({ keys }: KeysParams): DockGridColumnBox => ({
  width: COLUMN,
  dragMax: 600,
  panes: keys.map((key) => ({ key, weight: 1, tabs: [key] })),
});

const boxesOf = ({ columns }: CanDropParams): ReadonlyArray<DockGridColumnBox> | null =>
  columns.length === 0 ? null : columns.map((keys) => boxOf({ keys }));

type StateParams = {
  readonly dock: ReadonlyArray<ReadonlyArray<string>>;
  readonly foot: ReadonlyArray<string>;
};

type Committed = {
  readonly page: DockRect;
  readonly panes: ReadonlyArray<Pane>;
};

const committedOf = ({ dock, foot }: StateParams): Committed => {
  const boxes = dock.map((keys) => boxOf({ keys }));
  const span = COLUMN * boxes.length + GUTTER * Math.max(0, boxes.length - 1);
  const page = {
    x: AREA.x,
    y: AREA.y,
    width: AREA.width - (boxes.length === 0 ? 0 : span + GUTTER),
    height: AREA.height - (foot.length === 0 ? 0 : FOOT + GUTTER),
  };
  const grid = { x: AREA.x + AREA.width - span, y: AREA.y, width: span, height: AREA.height };
  const cellWidth = (page.width - FOOT_GAP * (foot.length - 1)) / Math.max(1, foot.length);
  return {
    page,
    panes: [
      ...shellFrameOf({ grid, boxes }).panes,
      ...foot.map((key, index) => ({
        key,
        rect: {
          x: page.x + index * (cellWidth + FOOT_GAP),
          y: page.y + page.height + GUTTER,
          width: cellWidth,
          height: FOOT,
        },
      })),
    ],
  };
};

type StubParams = {
  readonly element: Element;
  readonly rect: DockRect;
};

const stub = ({ element, rect }: StubParams): void => {
  element.getBoundingClientRect = () => new DOMRect(rect.x, rect.y, rect.width, rect.height);
};

type ZoneParams = {
  readonly before: Committed;
  readonly bottom: ReadonlyArray<string>;
};

type Case = {
  readonly name: string;
  readonly before: StateParams;
  readonly after: StateParams;
  readonly zoneOf: (params: ZoneParams) => DockDropZone;
};

const footOf = ({ before, bottom }: ZoneParams): DockFoot => {
  const cells = before.panes.filter((pane) => bottom.includes(pane.key));
  return {
    page: before.page,
    region: cells[0]?.rect ?? null,
    cells,
    height: FOOT,
    stageCells: 1,
  };
};

type ZoneByIdParams = {
  readonly zones: ReadonlyArray<DockDropZone>;
  readonly id: string;
};

const zoneById = ({ zones, id }: ZoneByIdParams): DockDropZone => {
  const zone = zones.find((candidate) => candidate.id === id);
  if (zone === undefined) {
    throw new Error(`zone ${id} exists`);
  }
  return zone;
};

const CASES: ReadonlyArray<Case> = [
  {
    name: 'the last dock pane to the foot: the dock closes',
    before: { dock: [['monitoring']], foot: [] },
    after: { dock: [], foot: ['monitoring'] },
    zoneOf: (params) =>
      zoneById({
        zones: dockFootZonesOf({
          shared: {
            dragKey: 'monitoring',
            unit: 'panel',
            columns: [['monitoring']],
            groups: {},
            bottom: [],
            canDrop: () => true,
          },
          foot: footOf(params),
          hasDock: true,
        }),
        id: 'foot:0',
      }),
  },
  {
    name: 'the last foot cell to the open dock: the foot closes',
    before: { dock: [['terminal']], foot: ['monitoring'] },
    after: { dock: [['terminal', 'monitoring']], foot: [] },
    zoneOf: ({ before }) => {
      const zones = dockDropZonesOf({
        dragKey: 'monitoring',
        unit: 'panel',
        columns: [['terminal']],
        groups: {},
        bottom: ['monitoring'],
        panes: before.panes.filter((pane) => pane.key === 'terminal'),
        dock: DOCK_RECT,
        canDrop: () => true,
      });
      const zone = zones.find((candidate) => candidate.target.at === 'below');
      if (zone === undefined) {
        throw new Error('a below zone exists');
      }
      return zone;
    },
  },
  {
    name: 'the last foot cell to an empty dock: the foot closes and the dock opens',
    before: { dock: [], foot: ['monitoring'] },
    after: { dock: [['monitoring']], foot: [] },
    zoneOf: (params) =>
      zoneById({
        zones: dockFootZonesOf({
          shared: {
            dragKey: 'monitoring',
            unit: 'panel',
            columns: [],
            groups: {},
            bottom: ['monitoring'],
            canDrop: () => true,
          },
          foot: footOf(params),
          hasDock: false,
        }),
        id: 'dock-new',
      }),
  },
];

type NearParams = {
  readonly got: DockRect;
  readonly want: DockRect;
};

const near = ({ got, want }: NearParams): void => {
  expect(Math.abs(got.x - want.x)).toBeLessThanOrEqual(TOLERANCE_PX);
  expect(Math.abs(got.y - want.y)).toBeLessThanOrEqual(TOLERANCE_PX);
  expect(Math.abs(got.width - want.width)).toBeLessThanOrEqual(TOLERANCE_PX);
  expect(Math.abs(got.height - want.height)).toBeLessThanOrEqual(TOLERANCE_PX);
};

let root: HTMLElement;
let unpublish: (() => void) | null = null;

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(() => {
  unpublish?.();
  unpublish = null;
  root.remove();
});

describe('the preview of a move that empties or opens a region', () => {
  it.each(CASES)('$name: every previewed rect is a rect of the layout after the drop', (item) => {
    const before = committedOf(item.before);
    const after = committedOf(item.after);
    const page = document.createElement('div');
    page.setAttribute('data-drawer-main', '');
    const wrap = document.createElement('div');
    wrap.setAttribute('data-dock-foot', '');
    root.append(page, wrap);
    stub({ element: page, rect: before.page });
    const footTop = before.page.y + before.page.height;
    stub({
      element: wrap,
      rect: { x: AREA.x, y: footTop, width: AREA.width, height: AREA.y + AREA.height - footTop },
    });
    const isDockOpen = item.before.dock.length > 0;
    const dockBoxes = item.before.dock.map((keys) => boxOf({ keys }));
    unpublish = dockFrameProbe.publish({
      probe: ({ layout }) => ({
        grid: isDockOpen ? DOCK_RECT : NO_RECT,
        now: { boxes: dockBoxes, mode: 'push' },
        next: {
          boxes: layout === undefined ? dockBoxes : layout.columns.map((keys) => boxOf({ keys })),
          mode: 'push',
        },
      }),
    });
    const zone = item.zoneOf({ before, bottom: item.before.foot });
    const press: DockPress = {
      key: 'monitoring',
      unit: 'panel',
      pointerId: 1,
      startX: 0,
      startY: 0,
      isActive: true,
      zones: [zone],
      names: {},
      dock: isDockOpen ? DOCK_RECT : null,
      panes: before.panes,
      title: 'monitoring',
      isKeyboard: false,
      intake: null,
    };

    const ghost = dockZoneGhostOf({
      press,
      zone,
      isSwap: false,
      boxesOf,
      grid: null,
      root,
      bottom: item.before.foot,
    });

    const framed = ghost?.frames?.find((frame) => frame.id === DOCK_LIVE_PAGE_ID);
    expect(framed).toBeDefined();
    near({ got: framed?.to ?? NO_RECT, want: after.page });
    const places = ghost?.places ?? [];
    for (const place of places) {
      const want = after.panes.find((pane) => pane.key === place.key);
      expect(want).toBeDefined();
      near({ got: place.rect, want: want?.rect ?? NO_RECT });
    }
    expect(places.map((place) => place.key).sort()).toEqual(
      after.panes.map((pane) => pane.key).sort(),
    );
  });
});

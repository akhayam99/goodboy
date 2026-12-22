import { describe, expect, it } from 'vitest';
import { dockDropZonesOf } from '../dockDropZonesOf';
import type { DockGridColumnBox } from '../dockGridColumnBox';
import { dockGridSpanOf } from '../dockGridSpanOf';
import { dockGridTracksOf } from '../dockGridTracksOf';
import type { DockLayout } from '../dockLayoutAfterMove';
import { dockRowsOf } from '../dockRowsOf';
import { DOCK_ROW_MIN_PX } from '../dockRowMin';
import { DRAWER_GUTTER } from '../drawerGeometry';
import { shellFrameOf } from '../shellFrameOf';

const WIDTH = 400;

const boxesOf = ({ layout }: { readonly layout: DockLayout }): ReadonlyArray<DockGridColumnBox> =>
  layout.columns.map((column) => ({
    width: WIDTH,
    dragMax: 600,
    panes: column.map((key) => ({ key, weight: 1, tabs: layout.groups[key] ?? [key] })),
  }));

const TODAY: DockLayout = { columns: [['terminal'], ['browser'], ['monitoring']], groups: {} };

const LIFT = dockGridSpanOf({ columns: boxesOf({ layout: TODAY }) });

const GRID = { x: 300, y: 50, width: LIFT, height: 600 };

const RIGHT = GRID.x + GRID.width;

const PANES = TODAY.columns.map((column, index) => ({
  key: column[0] ?? '',
  rect: { x: GRID.x + index * (WIDTH + DRAWER_GUTTER), y: GRID.y, width: WIDTH, height: 600 },
}));

type TracksParams = {
  readonly tracks: string;
  readonly height: number;
};

const resolvedRowsOf = ({ tracks, height }: TracksParams): ReadonlyArray<number> => {
  const [top, gutter, bottom] = tracks.split(' ');
  const read = (track: string | undefined): { readonly min: number; readonly fr: number } => {
    const match = /^minmax\((\d+)px,(\d+(?:\.\d+)?)fr\)$/.exec(track ?? '');
    return { min: Number(match?.[1]), fr: Number(match?.[2]) };
  };
  const first = read(top);
  const second = read(bottom);
  const room = height - Number.parseFloat(gutter ?? '0');
  const share = (room * first.fr) / (first.fr + second.fr);
  const topSize =
    share < first.min
      ? first.min
      : room - share < second.min
        ? Math.max(first.min, room - second.min)
        : share;
  return [topSize, room - topSize];
};

describe('the dock frame of a target', () => {
  it('keeps the right edge of the dock where the committed dock draws it, for every target', () => {
    const zones = dockDropZonesOf({
      dragKey: 'terminal',
      unit: 'cell',
      ...TODAY,
      panes: PANES,
      dock: GRID,
      canDrop: () => true,
    });

    expect(zones.length).toBeGreaterThan(0);
    zones.forEach((zone) => {
      const boxes = boxesOf({ layout: zone.layout });
      const frame = shellFrameOf({ grid: GRID, boxes });
      const last = frame.panes.at(-1);

      expect(frame.grid.x + frame.grid.width).toBe(RIGHT);
      expect(frame.grid.width).toBe(dockGridSpanOf({ columns: boxes }));
      expect((last?.rect.x ?? 0) + (last?.rect.width ?? 0)).toBe(RIGHT);
    });
  });

  it('moves every pane right when a column leaves, instead of drawing from the old left edge', () => {
    const stacked: DockLayout = { columns: [['terminal'], ['browser', 'monitoring']], groups: {} };

    const frame = shellFrameOf({ grid: GRID, boxes: boxesOf({ layout: stacked }) });
    const terminal = frame.panes.find((pane) => pane.key === 'terminal');

    expect(terminal?.rect.x).toBe(RIGHT - 2 * WIDTH - DRAWER_GUTTER);
    expect(terminal?.rect.x).not.toBe(GRID.x);
  });

  it('moves every pane left when a column is added', () => {
    const frame = shellFrameOf({
      grid: { ...GRID, x: 712, width: 2 * WIDTH + DRAWER_GUTTER },
      boxes: boxesOf({ layout: TODAY }),
    });

    expect(frame.panes[0]?.rect.x).toBe(RIGHT - LIFT);
  });

  it('gives the two rows of a stack the rows the committed tracks give', () => {
    [
      { top: 1, bottom: 1 },
      { top: 2, bottom: 1 },
      { top: 800, bottom: 200 },
      { top: 20, bottom: 1 },
      { top: 1, bottom: 20 },
    ].forEach(({ top, bottom }) => {
      const boxes: ReadonlyArray<DockGridColumnBox> = [
        {
          width: WIDTH,
          dragMax: 600,
          panes: [
            { key: 'terminal', weight: top },
            { key: 'browser', weight: bottom },
          ],
        },
      ];
      const rows = dockRowsOf({ height: 600, topWeight: top, bottomWeight: bottom });
      const [css] = resolvedRowsOf({
        tracks: dockGridTracksOf({ columns: boxes }).rows,
        height: 600,
      });

      expect(rows.top).toBeCloseTo(css ?? 0, 6);
      expect(rows.top).toBeGreaterThanOrEqual(DOCK_ROW_MIN_PX);
      expect(rows.bottom).toBeGreaterThanOrEqual(DOCK_ROW_MIN_PX);
    });
  });

  it('shrinks the page by the span a pushed dock gains, and gives it back when the dock floats', () => {
    const page = { x: 0, y: 50, width: 1000, height: 600 };
    const one = boxesOf({ layout: { columns: [['terminal']], groups: {} } });
    const two = boxesOf({ layout: { columns: [['terminal'], ['browser']], groups: {} } });

    const grown = shellFrameOf({
      grid: { ...GRID, width: WIDTH },
      boxes: two,
      page: {
        rect: page,
        now: { boxes: one, mode: 'push' },
        next: { boxes: two, mode: 'push' },
      },
    });
    const floated = shellFrameOf({
      grid: { ...GRID, width: WIDTH },
      boxes: two,
      page: {
        rect: page,
        now: { boxes: one, mode: 'push' },
        next: { boxes: two, mode: 'over' },
      },
    });

    expect(grown.page?.width).toBe(page.width - WIDTH - DRAWER_GUTTER);
    expect(floated.page?.width).toBe(page.width + WIDTH + DRAWER_GUTTER);
  });

  it('has no page when none was measured', () => {
    expect(shellFrameOf({ grid: GRID, boxes: boxesOf({ layout: TODAY }) }).page).toBeNull();
  });
});

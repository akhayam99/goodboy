import type { DockRect } from './dockDropZonesOf';
import type { DockGridColumnBox } from './dockGridColumnBox';
import { dockGridSpanOf } from './dockGridSpanOf';
import { dockRowsOf } from './dockRowsOf';
import { DRAWER_GUTTER } from './drawerGeometry';

export type ShellFrameDock = {
  readonly boxes: ReadonlyArray<DockGridColumnBox>;
  readonly mode: 'push' | 'over';
};

export type ShellPane = {
  readonly key: string;
  readonly rect: DockRect;
};

export type ShellFrame = {
  readonly grid: DockRect;
  readonly panes: ReadonlyArray<ShellPane>;
  readonly page: DockRect | null;
};

export type ShellPage = {
  readonly rect: DockRect;
  readonly now: ShellFrameDock;
  readonly next: ShellFrameDock;
};

type Params = {
  readonly grid: DockRect;
  readonly boxes: ReadonlyArray<DockGridColumnBox>;
  readonly page?: ShellPage;
};

type OccupiedParams = {
  readonly dock: ShellFrameDock;
};

const occupiedOf = ({ dock }: OccupiedParams): number =>
  dock.mode === 'push' && dock.boxes.length > 0
    ? dockGridSpanOf({ columns: dock.boxes }) + DRAWER_GUTTER
    : 0;

export const shellFrameOf = ({ grid, boxes, page }: Params): ShellFrame => {
  const span = dockGridSpanOf({ columns: boxes });
  const nextGrid = { x: grid.x + grid.width - span, y: grid.y, width: span, height: grid.height };
  const [first, second] = boxes.find((box) => box.panes.length > 1)?.panes ?? [];
  const rows =
    first === undefined || second === undefined
      ? null
      : dockRowsOf({ height: grid.height, topWeight: first.weight, bottomWeight: second.weight });
  let x = nextGrid.x;
  const panes = boxes.flatMap((box): ReadonlyArray<ShellPane> => {
    const left = x;
    x += box.width + DRAWER_GUTTER;
    return box.panes.map((pane, row) => {
      if (rows === null || box.panes.length < 2) {
        return {
          key: pane.key,
          rect: { x: left, y: grid.y, width: box.width, height: grid.height },
        };
      }
      return row === 0
        ? { key: pane.key, rect: { x: left, y: grid.y, width: box.width, height: rows.top } }
        : {
            key: pane.key,
            rect: {
              x: left,
              y: grid.y + rows.top + DRAWER_GUTTER,
              width: box.width,
              height: rows.bottom,
            },
          };
    });
  });
  return {
    grid: nextGrid,
    panes,
    page:
      page === undefined
        ? null
        : {
            ...page.rect,
            width: Math.max(
              0,
              page.rect.width + occupiedOf({ dock: page.now }) - occupiedOf({ dock: page.next }),
            ),
          },
  };
};

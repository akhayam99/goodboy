import type { DockRect } from './dockDropZonesOf';
import { dockFrameProbe } from './dockFrameProbe';
import { dockRectOf } from './dockRectOf';
import type { DockLayout } from './dockLayoutAfterMove';
import type { DropRoom } from './dropRoom/DropRoom';
import { dropMeasuredAtRest } from './dropRoom/dropRoomRest';
import { paneDropRegistry } from './pane/paneDropTarget';
import { shellFrameOf, type ShellFrameDock } from './shellFrameOf';
import { SHELL_GUTTER_PX } from './frameGeometry';

export const DOCK_LIVE_PAGE_ID = '#page';

export const DOCK_LIVE_CELL_PREFIX = 'stage:';

const MOVE_PX = 1;

export type DockFootHeights = {
  readonly now: number;
  readonly after: number;
};

type Params = {
  readonly root: HTMLElement | null;
  readonly layout: Pick<DockLayout, 'columns' | 'groups'>;
  readonly key?: string;
  readonly foot?: DockFootHeights;
};

export type DockLive = {
  readonly frames: ReadonlyArray<DropRoom>;
  readonly page: DockRect | null;
  readonly dock: DockRect | null;
};

type FootRoomParams = {
  readonly root: HTMLElement | null;
  readonly page: DockRect;
  readonly foot: DockFootHeights | undefined;
};

const NO_LIVE: DockLive = { frames: [], page: null, dock: null };

type OpenedParams = {
  readonly from: DockRect;
  readonly to: DockRect;
  readonly now: ShellFrameDock;
  readonly next: ShellFrameDock;
};

const openedDockOf = ({ from, to, now, next }: OpenedParams): DockRect | null => {
  if (now.boxes.length > 0 || next.boxes.length === 0 || next.mode !== 'push') {
    return null;
  }
  const x = to.x + to.width + SHELL_GUTTER_PX;
  return { x, y: to.y, width: from.x + from.width - x, height: to.height };
};

const footRoomOf = ({ root, page, foot }: FootRoomParams): DockRect => {
  const wrap = root?.querySelector('[data-dock-foot]');
  if (foot === undefined || foot.now === foot.after || wrap === null || wrap === undefined) {
    return page;
  }
  const edge = dockRectOf({ element: wrap });
  const taken = foot.after > 0 ? foot.after + SHELL_GUTTER_PX : 0;
  return { ...page, height: Math.max(0, edge.y + edge.height - page.y - taken) };
};

type MovedParams = {
  readonly from: DockRect;
  readonly to: DockRect;
};

const isMoved = ({ from, to }: MovedParams): boolean =>
  Math.abs(from.x - to.x) > MOVE_PX ||
  Math.abs(from.y - to.y) > MOVE_PX ||
  Math.abs(from.width - to.width) > MOVE_PX ||
  Math.abs(from.height - to.height) > MOVE_PX;

const liveOf = ({ root, layout, key, foot }: Params): DockLive => {
  const page = root?.querySelector('[data-drawer-main]');
  const answer = dockFrameProbe.frameOf({ layout });
  if (page === null || page === undefined || answer === null) {
    return NO_LIVE;
  }
  const from = dockRectOf({ element: page });
  const wide = shellFrameOf({
    grid: answer.grid,
    boxes: answer.next.boxes,
    page: { rect: from, now: answer.now, next: answer.next },
  }).page;
  if (wide === null) {
    return NO_LIVE;
  }
  const to = footRoomOf({ root, page: wide, foot });
  const target = paneDropRegistry.current();
  const stage = target?.stage() ?? null;
  const landings =
    target === null || stage === null
      ? null
      : (target.frames?.({
          width: stage.width + to.width - from.width,
          height: stage.height + to.height - from.height,
          without: key,
        }) ?? null);
  const cells = (target?.cells() ?? []).flatMap((cell): ReadonlyArray<DropRoom> => {
    const landed = landings?.find((landing) => landing.id === cell.id)?.rect;
    return landed === undefined || !isMoved({ from: cell.rect, to: landed })
      ? []
      : [
          {
            id: `${DOCK_LIVE_CELL_PREFIX}${cell.id}`,
            from: cell.rect,
            to: landed,
            isSizedByItself: true,
          },
        ];
  });
  return {
    page: to,
    dock: openedDockOf({ from, to, now: answer.now, next: answer.next }),
    frames: isMoved({ from, to }) ? [{ id: DOCK_LIVE_PAGE_ID, from, to }, ...cells] : cells,
  };
};

export const dockLiveOf = ({ root, layout, key, foot }: Params): DockLive =>
  dropMeasuredAtRest({ measure: () => liveOf({ root, layout, key, foot }) });

export const dockLiveFramesOf = ({ root, layout, key, foot }: Params): ReadonlyArray<DropRoom> =>
  dockLiveOf({ root, layout, key, foot }).frames;

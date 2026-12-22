import type { DockRect } from './dockDropZonesOf';
import { dockFrameProbe } from './dockFrameProbe';
import { dockRectOf } from './dockRectOf';
import type { DockLayout } from './dockLayoutAfterMove';
import type { DropRoom } from './dropRoom/DropRoom';
import { dropMeasuredAtRest } from './dropRoom/dropRoomRest';
import { paneDropRegistry } from './pane/paneDropTarget';
import { shellFrameOf } from './shellFrameOf';

export const DOCK_LIVE_PAGE_ID = '#page';

export const DOCK_LIVE_CELL_PREFIX = 'stage:';

const MOVE_PX = 1;

type Params = {
  readonly root: HTMLElement | null;
  readonly layout: Pick<DockLayout, 'columns' | 'groups'>;
  readonly key?: string;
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

const framesOf = ({ root, layout, key }: Params): ReadonlyArray<DropRoom> => {
  const page = root?.querySelector('[data-drawer-main]');
  const answer = dockFrameProbe.frameOf({ layout });
  if (page === null || page === undefined || answer === null) {
    return [];
  }
  const from = dockRectOf({ element: page });
  const to = shellFrameOf({
    grid: answer.grid,
    boxes: answer.next.boxes,
    page: { rect: from, now: answer.now, next: answer.next },
  }).page;
  if (to === null) {
    return [];
  }
  const target = paneDropRegistry.current();
  const stage = target?.stage() ?? null;
  const landings =
    target === null || stage === null
      ? null
      : (target.frames?.({ width: stage.width + to.width - from.width, without: key }) ?? null);
  const cells = (target?.cells() ?? []).flatMap((cell): ReadonlyArray<DropRoom> => {
    const landed = landings?.find((landing) => landing.id === cell.id)?.rect;
    return landed === undefined || !isMoved({ from: cell.rect, to: landed })
      ? []
      : [{ id: `${DOCK_LIVE_CELL_PREFIX}${cell.id}`, from: cell.rect, to: landed }];
  });
  return isMoved({ from, to }) ? [{ id: DOCK_LIVE_PAGE_ID, from, to }, ...cells] : cells;
};

export const dockLiveFramesOf = ({ root, layout, key }: Params): ReadonlyArray<DropRoom> =>
  dropMeasuredAtRest({ measure: () => framesOf({ root, layout, key }) });

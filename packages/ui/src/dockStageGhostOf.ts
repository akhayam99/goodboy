import type { DockRect } from './dockDropZonesOf';
import { dockFootLeftOf } from './dockFootLeftOf';
import { dockFrameProbe } from './dockFrameProbe';
import type { DockGhost } from './dockGhostOf';
import { DOCK_LIVE_PAGE_ID } from './dockLiveFramesOf';
import { dockRectOf } from './dockRectOf';
import type { DropRoom } from './dropRoom/DropRoom';
import { dropMeasuredAtRest } from './dropRoom/dropRoomRest';
import { shellFrameOf } from './shellFrameOf';

type Params = {
  readonly root: HTMLElement | null;
  readonly key: string;
  readonly slot: DockRect;
  readonly pageMinWidth: number | undefined;
  readonly hasBody: boolean;
};

const pageFramesOf = ({
  root,
  key,
  pageMinWidth,
}: Pick<Params, 'root' | 'key' | 'pageMinWidth'>): ReadonlyArray<DropRoom> => {
  const page = root?.querySelector('[data-drawer-main]') ?? null;
  const answer = dockFrameProbe.frameOf({ pageMinWidth, without: key });
  if (root === null || page === null || answer === null) {
    return [];
  }
  const from = dockRectOf({ element: page });
  const wide = shellFrameOf({
    grid: answer.grid,
    boxes: answer.next.boxes,
    page: { rect: from, now: answer.now, next: answer.next },
  }).page;
  if (wide === null) {
    return [];
  }
  const to = { ...wide, height: wide.height + dockFootLeftOf({ root, key }) };
  const isMoved =
    Math.abs(from.width - to.width) > 1 ||
    Math.abs(from.height - to.height) > 1 ||
    Math.abs(from.x - to.x) > 1;
  return isMoved ? [{ id: DOCK_LIVE_PAGE_ID, from, to }] : [];
};

export const dockStageGhostOf = ({ root, key, slot, pageMinWidth, hasBody }: Params): DockGhost => {
  const frames = dropMeasuredAtRest({ measure: () => pageFramesOf({ root, key, pageMinWidth }) });
  return {
    rect: slot,
    places: [{ key, rect: slot }],
    hasBody,
    ...(frames.length > 0 && { frames }),
  };
};

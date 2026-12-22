import { dockFrameProbe } from './dockFrameProbe';
import type { DropRoom } from './dropRoom/DropRoom';
import { dropMeasuredAtRest } from './dropRoom/dropRoomRest';
import { shellFrameOf } from './shellFrameOf';

export const DOCK_FOLLOW_PREFIX = 'dock:';

const MOVE_PX = 1;

type Params = {
  readonly pageMinWidth: number;
  readonly without?: string;
};

const followFramesOf = ({ pageMinWidth, without }: Params): ReadonlyArray<DropRoom> => {
  const answer = dockFrameProbe.frameOf({ pageMinWidth, without });
  if (answer === null) {
    return [];
  }
  const now = shellFrameOf({ grid: answer.grid, boxes: answer.now.boxes }).panes;
  const next = shellFrameOf({ grid: answer.grid, boxes: answer.next.boxes }).panes;
  return next.flatMap(({ key, rect: to }): ReadonlyArray<DropRoom> => {
    const from = now.find((pane) => pane.key === key)?.rect;
    const isMoved =
      from !== undefined &&
      (Math.abs(from.x - to.x) > MOVE_PX ||
        Math.abs(from.y - to.y) > MOVE_PX ||
        Math.abs(from.width - to.width) > MOVE_PX ||
        Math.abs(from.height - to.height) > MOVE_PX);
    return isMoved ? [{ id: `${DOCK_FOLLOW_PREFIX}${key}`, from, to }] : [];
  });
};

export const dockFollowRoomsOf = ({ pageMinWidth, without }: Params): ReadonlyArray<DropRoom> =>
  dropMeasuredAtRest({ measure: () => followFramesOf({ pageMinWidth, without }) });

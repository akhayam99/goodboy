import type { PaneCellBox, PaneLanding, PaneRect } from '@goodboy/ui';

type Params = {
  readonly cells: ReadonlyArray<PaneCellBox>;
  readonly landed: ReadonlyArray<PaneLanding>;
};

type StageRoom = {
  readonly id: string;
  readonly from: PaneRect;
  readonly to: PaneRect;
};

const MOVE_PX = 1;

export const stageGuestRoomsOf = ({ cells, landed }: Params): ReadonlyArray<StageRoom> =>
  cells.flatMap(({ id, rect: from }) => {
    const to = landed.find((entry) => entry.id === id)?.rect;
    if (to === undefined) {
      return [];
    }
    const isMoved =
      Math.abs(from.x - to.x) > MOVE_PX ||
      Math.abs(from.y - to.y) > MOVE_PX ||
      Math.abs(from.width - to.width) > MOVE_PX ||
      Math.abs(from.height - to.height) > MOVE_PX;
    return isMoved ? [{ id, from, to }] : [];
  });

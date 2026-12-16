import type { DockGhostPlace } from './dockGhostOf';
import type { DockPanePlace } from './dockPressOf';
import type { DropRoom } from './dropRoom/dropRoomOf';

type Params = {
  readonly panes: ReadonlyArray<DockPanePlace>;
  readonly places: ReadonlyArray<DockGhostPlace>;
  readonly liftedKey: string;
};

const MOVE_PX = 1;

export const dockRoomsOf = ({ panes, places, liftedKey }: Params): ReadonlyArray<DropRoom> =>
  panes.flatMap(({ key, rect }) => {
    const to = places.find((place) => place.key === key)?.rect;
    if (key === liftedKey || to === undefined) {
      return [];
    }
    const isMoved =
      Math.abs(rect.x - to.x) > MOVE_PX ||
      Math.abs(rect.y - to.y) > MOVE_PX ||
      Math.abs(rect.width - to.width) > MOVE_PX ||
      Math.abs(rect.height - to.height) > MOVE_PX;
    return isMoved ? [{ id: key, from: rect, to }] : [];
  });

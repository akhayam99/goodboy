import type { DropRoom } from '../dropRoom/dropRoomOf';
import type { PaneDragView } from './paneDragStore';

type Params = {
  readonly view: PaneDragView | null;
};

const MOVE_PX = 1;

export const paneRoomsOf = ({ view }: Params): ReadonlyArray<DropRoom> => {
  if (view === null || view.landing === null) {
    return [];
  }
  const { cells, landing } = view;
  return landing.flatMap(({ id, rect }) => {
    const from = cells.find((cell) => cell.id === id)?.rect;
    if (id === view.id || from === undefined) {
      return [];
    }
    const isMoved =
      Math.abs(from.x - rect.x) > MOVE_PX ||
      Math.abs(from.y - rect.y) > MOVE_PX ||
      Math.abs(from.width - rect.width) > MOVE_PX ||
      Math.abs(from.height - rect.height) > MOVE_PX;
    return isMoved ? [{ id, from, to: rect }] : [];
  });
};

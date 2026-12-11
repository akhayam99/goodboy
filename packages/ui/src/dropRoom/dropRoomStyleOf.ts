import type { DropRoom } from './dropRoomOf';

export type DropRoomStyle = {
  readonly transform: string;
  readonly width: string;
  readonly height: string;
  readonly transition: string;
};

type Params = {
  readonly room: DropRoom;
  readonly isAnimated: boolean;
};

const EASED = 'var(--duration-base) var(--ease-enter)';

export const DROP_ROOM_TRANSITION = `transform ${EASED}, width ${EASED}, height ${EASED}`;

export const dropRoomStyleOf = ({ room, isAnimated }: Params): DropRoomStyle => {
  const { from, to } = room;
  return {
    transform: `translate(${to.x - from.x}px, ${to.y - from.y}px)`,
    width: `${to.width}px`,
    height: `${to.height}px`,
    transition: isAnimated ? DROP_ROOM_TRANSITION : 'none',
  };
};

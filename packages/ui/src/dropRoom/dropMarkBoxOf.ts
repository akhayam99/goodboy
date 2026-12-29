import type { PaneRect } from '../pane/paneTree';
import type { DropMarkShape } from './dropMarkShape';

type Params = {
  readonly mark: DropMarkShape;
  readonly isArmed: boolean;
};

type BoxParams = {
  readonly rect: PaneRect;
  readonly amount: number;
};

const QUIET_BAR_PX = 2;
const REPLACE_INSET_PX = 4;
const INSERT_HEIGHT_PX = 24;

const insetOf = ({ rect, amount }: BoxParams): PaneRect => ({
  x: rect.x + amount,
  y: rect.y + amount,
  width: Math.max(0, rect.width - amount * 2),
  height: Math.max(0, rect.height - amount * 2),
});

export const dropMarkBoxOf = ({ mark, isArmed }: Params): PaneRect => {
  const { rect } = mark;
  if (mark.kind === 'replace') {
    return insetOf({ rect, amount: REPLACE_INSET_PX });
  }
  if (mark.kind === 'insert' && rect.width <= rect.height) {
    return {
      x: rect.x,
      y: rect.y + (rect.height - INSERT_HEIGHT_PX) / 2,
      width: rect.width,
      height: INSERT_HEIGHT_PX,
    };
  }
  if (mark.kind === 'edge' && !isArmed) {
    const isVertical = mark.side === 'left' || mark.side === 'right';
    const lost = rect.width - QUIET_BAR_PX;
    const lostY = rect.height - QUIET_BAR_PX;
    return isVertical
      ? { ...rect, x: rect.x + lost / 2, width: QUIET_BAR_PX }
      : { ...rect, y: rect.y + lostY / 2, height: QUIET_BAR_PX };
  }
  return rect;
};

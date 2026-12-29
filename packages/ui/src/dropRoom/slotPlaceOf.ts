import type { DragPointValue } from './createDragPoint';

type Params = {
  readonly slot: HTMLElement | null;
};

export const slotPlaceOf = ({ slot }: Params): DragPointValue | null => {
  if (slot === null) {
    return null;
  }
  const { x, y, height } = slot.getBoundingClientRect();
  const viewport = slot.closest('[data-scroll-viewport]')?.getBoundingClientRect();
  const middle = y + height / 2;
  const isOutOfView = viewport !== undefined && (middle < viewport.top || middle > viewport.bottom);
  return isOutOfView ? null : { x, y };
};

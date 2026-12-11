import type { PaneRect, PaneSide } from '../pane/paneTree';
import { DROP_SLOT } from './dropSlotSpec';

type Params = {
  readonly bounds: PaneRect;
  readonly side: PaneSide | null;
};

type FitParams = {
  readonly room: number;
  readonly size: number;
};

const fitOf = ({ room, size }: FitParams): number => Math.max(0, Math.min(size, room));

export const dropSlotRectOf = ({ bounds, side }: Params): PaneRect => {
  const width = fitOf({ room: bounds.width - DROP_SLOT.inset * 2, size: DROP_SLOT.width });
  const height = fitOf({ room: bounds.height - DROP_SLOT.inset * 2, size: DROP_SLOT.height });
  const centeredX = bounds.x + (bounds.width - width) / 2;
  const centeredY = bounds.y + (bounds.height - height) / 2;
  if (side === 'left') {
    return { x: bounds.x + DROP_SLOT.inset, y: centeredY, width, height };
  }
  if (side === 'right') {
    return { x: bounds.x + bounds.width - DROP_SLOT.inset - width, y: centeredY, width, height };
  }
  if (side === 'top') {
    return { x: centeredX, y: bounds.y + DROP_SLOT.inset, width, height };
  }
  if (side === 'bottom') {
    return { x: centeredX, y: bounds.y + bounds.height - DROP_SLOT.inset - height, width, height };
  }
  return { x: centeredX, y: centeredY, width, height };
};

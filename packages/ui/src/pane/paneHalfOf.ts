import type { PaneRect, PaneSide } from './paneTree';

type Params = {
  readonly rect: PaneRect;
  readonly side: PaneSide;
};

export const paneHalfOf = ({ rect, side }: Params): PaneRect => {
  if (side === 'left') {
    return { ...rect, width: rect.width / 2 };
  }
  if (side === 'right') {
    return { ...rect, x: rect.x + rect.width / 2, width: rect.width / 2 };
  }
  if (side === 'top') {
    return { ...rect, height: rect.height / 2 };
  }
  return { ...rect, y: rect.y + rect.height / 2, height: rect.height / 2 };
};

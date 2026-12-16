type RectParams = {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
};

type Params = {
  readonly rect: RectParams;
  readonly x: number;
  readonly y: number;
};

const DRAG_HOLD_PX = 8;

export const dragHoldsTarget = ({ rect, x, y }: Params): boolean =>
  x >= rect.x - DRAG_HOLD_PX &&
  x <= rect.x + rect.width + DRAG_HOLD_PX &&
  y >= rect.y - DRAG_HOLD_PX &&
  y <= rect.y + rect.height + DRAG_HOLD_PX;

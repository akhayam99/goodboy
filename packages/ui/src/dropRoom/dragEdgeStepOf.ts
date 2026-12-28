type Params = {
  readonly y: number;
  readonly top: number;
  readonly bottom: number;
};

const EDGE_PX = 28;
const MAX_STEP_PX = 9;

export const dragEdgeStepOf = ({ y, top, bottom }: Params): number => {
  const reach = Math.min(EDGE_PX, (bottom - top) / 3);
  if (reach <= 0 || y < top || y > bottom) {
    return 0;
  }
  if (y < top + reach) {
    return ((y - top - reach) / reach) * MAX_STEP_PX;
  }
  return Math.max(0, (y - bottom + reach) / reach) * MAX_STEP_PX;
};

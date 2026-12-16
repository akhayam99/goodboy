import type { PaneRect, PaneSide } from '../pane/paneTree';

type Params = {
  readonly bounds: PaneRect;
  readonly side: PaneSide;
};

type SpanParams = {
  readonly length: number;
};

const DROP_BAR_ARMED_PX = 3;
const END_INSET_PX = 12;
const EDGE_INSET_PX = 4;
const MAX_LENGTH_PX = 240;

const barLengthOf = ({ length }: SpanParams): number =>
  Math.max(0, Math.min(MAX_LENGTH_PX, length - END_INSET_PX * 2));

export const dropEdgeBarOf = ({ bounds, side }: Params): PaneRect => {
  if (side === 'left' || side === 'right') {
    const height = barLengthOf({ length: bounds.height });
    const x =
      side === 'left'
        ? bounds.x + EDGE_INSET_PX
        : bounds.x + bounds.width - EDGE_INSET_PX - DROP_BAR_ARMED_PX;
    return { x, y: bounds.y + (bounds.height - height) / 2, width: DROP_BAR_ARMED_PX, height };
  }
  const width = barLengthOf({ length: bounds.width });
  const y =
    side === 'top'
      ? bounds.y + EDGE_INSET_PX
      : bounds.y + bounds.height - EDGE_INSET_PX - DROP_BAR_ARMED_PX;
  return { x: bounds.x + (bounds.width - width) / 2, y, width, height: DROP_BAR_ARMED_PX };
};

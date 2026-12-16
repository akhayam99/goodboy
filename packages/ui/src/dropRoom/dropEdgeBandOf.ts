import { SPACE_PX } from '../paneRhythm';
import type { PaneRect, PaneSide } from '../pane/paneTree';

type Params = {
  readonly bounds: PaneRect;
  readonly side: PaneSide | null;
};

type FitParams = {
  readonly room: number;
  readonly size: number;
};

const BAND_WIDTH_PX = 120;
const BAND_HEIGHT_PX = 56;
const BAND_INSET_PX = SPACE_PX.default;

const fitOf = ({ room, size }: FitParams): number => Math.max(0, Math.min(size, room));

export const dropEdgeBandOf = ({ bounds, side }: Params): PaneRect => {
  const width = fitOf({ room: bounds.width - BAND_INSET_PX * 2, size: BAND_WIDTH_PX });
  const height = fitOf({ room: bounds.height - BAND_INSET_PX * 2, size: BAND_HEIGHT_PX });
  const centeredX = bounds.x + (bounds.width - width) / 2;
  const centeredY = bounds.y + (bounds.height - height) / 2;
  if (side === 'left') {
    return { x: bounds.x + BAND_INSET_PX, y: centeredY, width, height };
  }
  if (side === 'right') {
    return { x: bounds.x + bounds.width - BAND_INSET_PX - width, y: centeredY, width, height };
  }
  if (side === 'top') {
    return { x: centeredX, y: bounds.y + BAND_INSET_PX, width, height };
  }
  if (side === 'bottom') {
    return { x: centeredX, y: bounds.y + bounds.height - BAND_INSET_PX - height, width, height };
  }
  return { x: centeredX, y: centeredY, width, height };
};

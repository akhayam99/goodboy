import { FIT_GAP_PX, FIT_MORE_PX, FIT_PIN_PX, FIT_SHOWN_MIN_PX } from './tabFitOf';

type Params = {
  readonly widthPx: number | null;
  readonly pinCount: number;
  readonly hasShownTab: boolean;
  readonly reservedPx: number;
};

export const pinFitOf = ({ widthPx, pinCount, hasShownTab, reservedPx }: Params): number => {
  if (widthPx === null) {
    return pinCount;
  }
  const pinPx = FIT_PIN_PX + FIT_GAP_PX;
  const floorPx = reservedPx + (hasShownTab ? FIT_SHOWN_MIN_PX + FIT_GAP_PX : 0);
  if (pinCount * pinPx + floorPx <= widthPx) {
    return pinCount;
  }
  return Math.min(pinCount, Math.max(0, Math.floor((widthPx - floorPx - FIT_MORE_PX) / pinPx)));
};

type Params = {
  readonly size: number;
};

const BAND_RATIO = 0.25;
const BAND_MIN_PX = 56;
const BAND_MAX_PX = 160;

export const dropBandPxOf = ({ size }: Params): number =>
  Math.min(BAND_MAX_PX, Math.max(BAND_MIN_PX, size * BAND_RATIO));

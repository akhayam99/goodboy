type Params = {
  readonly viewportHeight: number;
  readonly headerHeight: number;
};

const HEADER_GAP_PX = 8;
const TOP_SHARE = 0.25;

export const revealOffsetOf = ({ viewportHeight, headerHeight }: Params): number =>
  Math.round(Math.max(headerHeight + HEADER_GAP_PX, viewportHeight * TOP_SHARE));

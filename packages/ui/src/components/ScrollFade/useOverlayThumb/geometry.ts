const MIN_THUMB_LENGTH = 24;
export const TRACK_INSET = 8;

export type ThumbGeometryParams = {
  readonly scrollSize: number;
  readonly clientSize: number;
  readonly scrollPos: number;
  readonly trackLength?: number;
};

export type ThumbGeometry = {
  readonly hasOverflow: boolean;
  readonly length: number;
  readonly offset: number;
};

export const thumbGeometry = ({
  scrollSize,
  clientSize,
  scrollPos,
  trackLength: measuredTrackLength,
}: ThumbGeometryParams): ThumbGeometry => {
  const hasOverflow = scrollSize > clientSize + 1;
  if (!hasOverflow) {
    return { hasOverflow, length: 0, offset: 0 };
  }
  const trackLength = measuredTrackLength ?? clientSize - TRACK_INSET;
  const visibleSize = trackLength + TRACK_INSET;
  const contentSize = scrollSize - (clientSize - visibleSize);
  const length = Math.max(MIN_THUMB_LENGTH, (visibleSize / contentSize) * trackLength);
  const maxScroll = scrollSize - clientSize;
  const offset = maxScroll <= 0 ? 0 : (scrollPos / maxScroll) * (trackLength - length);
  return { hasOverflow, length, offset };
};

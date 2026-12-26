import type { MountId } from '@goodboy/types';
import type { SeriesPart, SeriesStrip } from '../../../../../store/slices/pr-series/seriesStripsOf';

type Params = {
  readonly strips: ReadonlyArray<SeriesStrip>;
  readonly mountId: MountId | null;
};

export const nextInSeriesOf = ({ strips, mountId }: Params): SeriesPart | null => {
  const strip = strips.find(({ parts }) => parts.some((part) => part.mountId === mountId));
  const own = strip?.parts.find((part) => part.mountId === mountId);
  if (mountId === null || strip === undefined || own === undefined) {
    return null;
  }
  return (
    strip.parts.find(
      (part) => part.ordinal > own.ordinal && part.state === 'open' && part.number !== null,
    ) ?? null
  );
};

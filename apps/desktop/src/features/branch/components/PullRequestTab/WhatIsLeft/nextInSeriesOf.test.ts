// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { brandId, type MountId, type PrSeriesId } from '@goodboy/types';
import type { SeriesPart, SeriesStrip } from '../../../../../store/slices/pr-series/seriesStripsOf';
import { nextInSeriesOf } from './nextInSeriesOf';

type PartParams = Pick<SeriesPart, 'ordinal' | 'state'> & Partial<SeriesPart>;

const partOf = ({ ordinal, state, ...rest }: PartParams): SeriesPart => ({
  ordinal,
  state,
  label: `Part ${ordinal}`,
  mountId: brandId<MountId>({ value: `mount-${ordinal}` }),
  provider: 'github',
  number: 300 + ordinal,
  ...rest,
});

type StripParams = {
  readonly parts: ReadonlyArray<SeriesPart>;
};

const stripOf = ({ parts }: StripParams): SeriesStrip => ({
  id: brandId<PrSeriesId>({ value: 'series-retry' }),
  name: 'Retry budget',
  total: parts.length,
  current: 1,
  parts,
});

const OWN = brandId<MountId>({ value: 'mount-1' });

describe('nextInSeriesOf', () => {
  it('names the first open request after this one', () => {
    const strips = [
      stripOf({
        parts: [
          partOf({ ordinal: 1, state: 'merged' }),
          partOf({ ordinal: 2, state: 'merged' }),
          partOf({ ordinal: 3, state: 'open' }),
        ],
      }),
    ];

    expect(nextInSeriesOf({ strips, mountId: OWN })?.number).toBe(303);
  });

  it('names nothing without a request to open, or outside a series', () => {
    const strips = [
      stripOf({
        parts: [
          partOf({ ordinal: 1, state: 'merged' }),
          partOf({ ordinal: 2, state: 'open', number: null }),
        ],
      }),
    ];

    expect(nextInSeriesOf({ strips, mountId: OWN })).toBeNull();
    expect(nextInSeriesOf({ strips: [], mountId: OWN })).toBeNull();
    expect(nextInSeriesOf({ strips, mountId: null })).toBeNull();
  });
});

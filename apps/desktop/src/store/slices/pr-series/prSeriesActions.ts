import type { SliceDeps } from '../../slice-types';
import { createPrSeries } from './createPrSeries';
import { mergeSeriesInOrder } from './mergeSeriesInOrder';
import { setPrSeriesMember } from './setPrSeriesMember';
import { startMergeTrain } from './startMergeTrain';

export const createPrSeriesActions = ({ set, get }: SliceDeps) => ({
  createPrSeries: createPrSeries(set, get),
  setPrSeriesMember: setPrSeriesMember(set, get),
  mergeSeriesInOrder: mergeSeriesInOrder({ get }),
  startMergeTrain: startMergeTrain({ set, get }),
});

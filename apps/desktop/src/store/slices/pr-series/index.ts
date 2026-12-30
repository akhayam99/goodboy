import { onDemandActions } from '../../onDemandActions';
import type { SliceDeps } from '../../slice-types';
import { dismissMergeTrain } from './dismissMergeTrain';
import { loadPrSeries } from './loadPrSeries';
import { stopMergeTrainAfterThis } from './stopMergeTrainAfterThis';

export { prSeriesInitialState } from './state';

export const createPrSeriesSlice = ({ set, get }: SliceDeps) => {
  const later = onDemandActions({
    get,
    title: "Couldn't change these pull requests",
    load: async () => (await import('./prSeriesActions')).createPrSeriesActions({ set, get }),
  });
  return {
    createPrSeries: later((actions) => actions.createPrSeries),
    setPrSeriesMember: later((actions) => actions.setPrSeriesMember),
    loadPrSeries: loadPrSeries(set, get),
    mergeSeriesInOrder: later((actions) => actions.mergeSeriesInOrder),
    startMergeTrain: later((actions) => actions.startMergeTrain),
    stopMergeTrainAfterThis: stopMergeTrainAfterThis({ set }),
    dismissMergeTrain: dismissMergeTrain({ set }),
  };
};

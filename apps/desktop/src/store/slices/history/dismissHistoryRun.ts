import type { SliceDeps } from '../../slice-types';
import type { HistoryMountInput } from './types';

export const dismissHistoryRun = ({ set }: SliceDeps) => {
  return ({ mountId }: HistoryMountInput): void => {
    set((state) => {
      if (state.historyRuns[mountId] === undefined) {
        return state;
      }
      const { [mountId]: _dropped, ...rest } = state.historyRuns;
      return { historyRuns: rest };
    });
  };
};

import type { SliceDeps } from '../../slice-types';
import type { AskTabListParams } from './types';

export const askTabList = ({ set }: SliceDeps) => {
  return ({ sessionId, words }: AskTabListParams): void => {
    set((state) => ({
      browserTabListAsks: { ...state.browserTabListAsks, [sessionId]: { words } },
    }));
  };
};

import type { SliceDeps } from '../../slice-types';
import type { SessionParams } from './types';

export const clearTabListAsk = ({ set }: SliceDeps) => {
  return ({ sessionId }: SessionParams): void => {
    set((state) => {
      if (state.browserTabListAsks[sessionId] === undefined) {
        return state;
      }
      const rest = { ...state.browserTabListAsks };
      delete rest[sessionId];
      return { browserTabListAsks: rest };
    });
  };
};

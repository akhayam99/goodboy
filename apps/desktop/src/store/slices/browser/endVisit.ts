import type { SliceDeps } from '../../slice-types';
import type { SessionParams } from './types';

export const endVisit = ({ set }: SliceDeps) => {
  return ({ sessionId }: SessionParams): void => {
    set((state) => {
      if ((state.browserVisitedTab[sessionId] ?? null) === null) {
        return state;
      }
      return { browserVisitedTab: { ...state.browserVisitedTab, [sessionId]: null } };
    });
  };
};

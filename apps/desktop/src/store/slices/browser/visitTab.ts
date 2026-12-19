import type { SliceDeps } from '../../slice-types';
import type { VisitTabParams } from './types';

export const visitTab = ({ set }: SliceDeps) => {
  return ({ hostSessionId, ownerSessionId, tabId }: VisitTabParams): boolean => {
    let isVisiting = false;
    set((state) => {
      const isKnown = (state.browserSessionTabs[ownerSessionId] ?? []).some(
        (tab) => tab.id === tabId,
      );
      if (!isKnown || hostSessionId === ownerSessionId) {
        return state;
      }
      isVisiting = true;
      return {
        browserVisitedTab: {
          ...state.browserVisitedTab,
          [hostSessionId]: { ownerSessionId, tabId, isEnded: false },
        },
        browserShownPin: { ...state.browserShownPin, [hostSessionId]: null },
      };
    });
    return isVisiting;
  };
};

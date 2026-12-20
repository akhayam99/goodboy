import type { SliceDeps } from '../../slice-types';
import { sessionTitle } from '../../../shared/utils/sessionTitle';
import { sessionById } from '../sessions/sessionIndex';
import type { VisitTabParams } from './types';

const OWNER_FALLBACK = 'another session';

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
      const owner = sessionById(state.sessions, ownerSessionId);
      const ownerTitle = owner === undefined ? OWNER_FALLBACK : sessionTitle({ session: owner });
      isVisiting = true;
      return {
        browserVisitedTab: {
          ...state.browserVisitedTab,
          [hostSessionId]: { ownerSessionId, tabId, ownerTitle, end: null },
        },
        browserShownPin: { ...state.browserShownPin, [hostSessionId]: null },
      };
    });
    return isVisiting;
  };
};

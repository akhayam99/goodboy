import type { SliceDeps } from '../../slice-types';
import { browserLendWrites } from './browserLendWrites';
import type { CancelStartParams } from './types';
import { withoutStart } from './withStart';

export const cancelStart = ({ set, get }: SliceDeps) => {
  return ({ sessionId, delegationId }: CancelStartParams): void => {
    const start = get().browserStarts[sessionId];
    if (start?.delegationId !== delegationId) {
      return;
    }
    browserLendWrites.starts.cancel({ key: browserLendWrites.startKey({ sessionId }) });
    set((state) => ({
      browserStarts: withoutStart({ starts: state.browserStarts, sessionId, delegationId }),
    }));
    if (start.tabId !== null && get().browserLends[sessionId]?.[start.tabId]?.state === 'lent') {
      void get().takeBackBrowserTab({ tabId: start.tabId, sessionId });
    }
  };
};

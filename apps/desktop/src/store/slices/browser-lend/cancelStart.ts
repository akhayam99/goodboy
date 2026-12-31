import type { SliceDeps } from '../../slice-types';
import { browserLendWrites } from './browserLendWrites';
import { startWrites } from './startWrites';
import type { CancelStartParams } from './types';

export const cancelStart = ({ set, get }: SliceDeps) => {
  return ({ sessionId, delegationId }: CancelStartParams): void => {
    browserLendWrites.works.cancel({
      key: browserLendWrites.workKey({ sessionId, delegationId }),
    });
    const start = get().browserStarts[sessionId];
    if (start?.delegationId !== delegationId) {
      return;
    }
    browserLendWrites.starts.cancel({ key: browserLendWrites.startKey({ sessionId }) });
    startWrites({ set }).drop({ sessionId, delegationId });
    if (start.tabId !== null && get().browserLends[sessionId]?.[start.tabId] !== undefined) {
      void get().takeBackBrowserTab({ tabId: start.tabId, sessionId });
    }
  };
};

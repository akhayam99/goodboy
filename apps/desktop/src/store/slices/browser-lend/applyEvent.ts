import type { SliceDeps } from '../../slice-types';
import { browserLendWrites } from './browserLendWrites';
import { lentOf } from './lentOf';
import { settleStart } from './settleStart';
import type { ApplyLendEventParams } from './types';
import { withLend, withoutLend } from './withLend';

export const applyEvent = ({ set, get }: SliceDeps) => {
  return ({ event }: ApplyLendEventParams): void => {
    const known = get().browserLends[event.sessionId]?.[event.tabId];
    if (known !== undefined && event.generation < known.generation) {
      return;
    }
    browserLendWrites.hear({ tabId: event.tabId });
    const isConfirmingTakeBack =
      event.endReason === 'taken' && browserLendWrites.isTakingBack({ tabId: event.tabId });
    if (event.state === 'ended' && !isConfirmingTakeBack) {
      browserLendWrites.tabs.cancel({ key: browserLendWrites.tabKey({ tabId: event.tabId }) });
    }
    set((state) => {
      if (event.state === 'ended') {
        return {
          browserLends: withoutLend({
            lends: state.browserLends,
            sessionId: event.sessionId,
            tabId: event.tabId,
          }),
        };
      }
      const before = state.browserLends[event.sessionId]?.[event.tabId];
      return {
        browserLends: withLend({
          lends: state.browserLends,
          lend: lentOf({ lend: event, before }),
        }),
      };
    });
    void settleStart({ set, get })({ sessionId: event.sessionId });
  };
};

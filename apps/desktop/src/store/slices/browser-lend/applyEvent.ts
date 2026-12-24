import type { SliceDeps } from '../../slice-types';
import { browserLendWrites } from './browserLendWrites';
import { lentOf } from './lentOf';
import { settleStart } from './settleStart';
import type { ApplyLendEventParams, BrowserLend } from './types';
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
      const before = state.browserLends[event.sessionId]?.[event.tabId];
      if (event.state === 'lent') {
        return {
          browserLends: withLend({
            lends: state.browserLends,
            lend: lentOf({ lend: event, before }),
          }),
        };
      }
      if (event.endReason !== 'origin') {
        return {
          browserLends: withoutLend({
            lends: state.browserLends,
            sessionId: event.sessionId,
            tabId: event.tabId,
          }),
        };
      }
      const ended: BrowserLend = {
        tabId: event.tabId,
        sessionId: event.sessionId,
        origin: event.origin,
        state: 'ended',
        endReason: 'origin',
        lastRead: event.lastRead ?? before?.lastRead ?? null,
        readKinds: before?.readKinds ?? [],
        canAct: false,
        isActSupported: event.isActSupported,
        lastAct: event.lastAct ?? before?.lastAct ?? null,
        ask: null,
        isAtSignIn: false,
        isAway: false,
        isReady: false,
        generation: event.generation,
        askEnd: null,
      };
      return { browserLends: withLend({ lends: state.browserLends, lend: ended }) };
    });
    void settleStart({ set, get })({ sessionId: event.sessionId });
  };
};

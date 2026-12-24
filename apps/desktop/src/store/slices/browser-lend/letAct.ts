import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { SliceDeps } from '../../slice-types';
import { browserLendWrites } from './browserLendWrites';
import { lentOf } from './lentOf';
import type { LendOutcome, LendTabParams, TabLend } from './types';
import { withLend } from './withLend';

export const letAct = ({ set }: SliceDeps) => {
  return async ({ tabId, sessionId }: LendTabParams): Promise<LendOutcome> => {
    const pressKey = browserLendWrites.actKey({ tabId });
    if (!browserLendWrites.beginPress({ key: pressKey })) {
      return { kind: 'stale' };
    }
    const claimed = browserLendWrites.tabs.claim({ key: browserLendWrites.tabKey({ tabId }) });
    const since = browserLendWrites.beginLoad();
    try {
      const lend = await invokeCommand<TabLend>('browser_tab_let_act', {
        args: { tabId, sessionId },
      });
      if (!claimed.isCurrent()) {
        return { kind: 'stale' };
      }
      if (browserLendWrites.wasHeardSince({ tabId, since })) {
        return { kind: 'done' };
      }
      set((state) => ({
        browserLends: withLend({
          lends: state.browserLends,
          lend: lentOf({ lend, before: state.browserLends[lend.sessionId]?.[lend.tabId] }),
        }),
      }));
      return { kind: 'done' };
    } catch (error) {
      return claimed.isCurrent() ? { kind: 'refused', error } : { kind: 'stale' };
    } finally {
      browserLendWrites.endPress({ key: pressKey });
    }
  };
};

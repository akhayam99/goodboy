import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { SliceDeps } from '../../slice-types';
import { browserLendWrites } from './browserLendWrites';
import { lentOf } from './lentOf';
import type { LendOutcome, LendSiteParams, TabLend } from './types';
import { withLend } from './withLend';

export const lendTab = ({ set }: SliceDeps) => {
  return async ({ tabId, sessionId, site }: LendSiteParams): Promise<LendOutcome> => {
    const claimed = browserLendWrites.tabs.claim({ key: browserLendWrites.tabKey({ tabId }) });
    const since = browserLendWrites.beginLoad();
    try {
      const lend = await invokeCommand<TabLend>('browser_tab_lend', {
        args: { tabId, sessionId, site },
      });
      if (!claimed.isCurrent()) {
        return { kind: 'stale' };
      }
      set((state) => {
        const before = state.browserLends[lend.sessionId]?.[lend.tabId];
        const isOvertaken =
          before !== undefined &&
          before.generation >= lend.generation &&
          browserLendWrites.wasHeardSince({ tabId, since });
        if (isOvertaken) {
          return state;
        }
        return {
          browserLends: withLend({ lends: state.browserLends, lend: lentOf({ lend, before }) }),
        };
      });
      return { kind: 'done' };
    } catch (error) {
      return claimed.isCurrent() ? { kind: 'refused', error } : { kind: 'stale' };
    }
  };
};

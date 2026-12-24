import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { SliceDeps } from '../../slice-types';
import { browserLendWrites } from './browserLendWrites';
import { settleStart } from './settleStart';
import type { LendOutcome, LendTabParams } from './types';
import { withoutLend } from './withLend';

export const takeBackTab = ({ set, get }: SliceDeps) => {
  return async ({ tabId, sessionId }: LendTabParams): Promise<LendOutcome> => {
    const claimed = browserLendWrites.tabs.claim({ key: browserLendWrites.tabKey({ tabId }) });
    browserLendWrites.beginTakeBack({ tabId });
    try {
      await invokeCommand<null>('browser_tab_take_back', { args: { tabId } });
      if (!claimed.isCurrent()) {
        return { kind: 'stale' };
      }
      set((state) => ({
        browserLends: withoutLend({ lends: state.browserLends, sessionId, tabId }),
      }));
      void settleStart({ set, get })({ sessionId });
      return { kind: 'done' };
    } catch (error) {
      return claimed.isCurrent() ? { kind: 'refused', error } : { kind: 'stale' };
    } finally {
      browserLendWrites.endTakeBack({ tabId });
    }
  };
};

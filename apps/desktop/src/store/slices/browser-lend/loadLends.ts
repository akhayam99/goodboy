import { invokeCommand } from '../../../shared/lib/invokeCommand';
import { CHECK_STATE } from '../notifications/errorRecovery';
import type { SliceDeps } from '../../slice-types';
import { browserLendWrites } from './browserLendWrites';
import { lentOf } from './lentOf';
import { settleStart } from './settleStart';
import type { BrowserLend, LoadLendsParams, TabLend } from './types';

type MergeParams = {
  readonly before: Readonly<Record<string, BrowserLend>>;
  readonly lends: ReadonlyArray<TabLend>;
  readonly since: number;
};

const mergedOf = ({ before, lends, since }: MergeParams): Readonly<Record<string, BrowserLend>> => {
  const kept = Object.entries(before).filter(
    ([tabId, lend]) => lend.state === 'ended' || browserLendWrites.wasHeardSince({ tabId, since }),
  );
  const fresh = lends
    .filter((lend) => !browserLendWrites.wasHeardSince({ tabId: lend.tabId, since }))
    .map((lend): [string, BrowserLend] => [
      lend.tabId,
      lentOf({ lend, before: before[lend.tabId] }),
    ]);
  const ended = kept.filter(([tabId]) => !fresh.some(([freshId]) => freshId === tabId));
  return Object.fromEntries([...ended, ...fresh]);
};

export const loadLends = ({ set, get }: SliceDeps) => {
  return async ({ sessionId }: LoadLendsParams): Promise<void> => {
    const claimed = browserLendWrites.loads.claim({
      key: browserLendWrites.loadKey({ sessionId }),
    });
    const since = browserLendWrites.beginLoad();
    try {
      const lends = await invokeCommand<ReadonlyArray<TabLend>>('browser_tab_lends', {
        args: { sessionId },
      });
      if (!claimed.isCurrent()) {
        return;
      }
      const merged = mergedOf({ before: get().browserLends[sessionId] ?? {}, lends, since });
      set((state) => {
        if (Object.keys(merged).length === 0) {
          if (state.browserLends[sessionId] === undefined) {
            return state;
          }
          return {
            browserLends: Object.fromEntries(
              Object.entries(state.browserLends).filter(([key]) => key !== sessionId),
            ),
          };
        }
        return { browserLends: { ...state.browserLends, [sessionId]: merged } };
      });
      void settleStart({ set, get })({ sessionId });
    } catch (error) {
      if (!claimed.isCurrent()) {
        return;
      }
      await get().reportError({
        recovery: CHECK_STATE,
        title: "Couldn't load the lent tabs",
        error,
        sessionId,
      });
    }
  };
};

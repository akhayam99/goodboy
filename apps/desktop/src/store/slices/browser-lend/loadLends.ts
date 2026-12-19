import { invokeCommand } from '../../../shared/lib/invokeCommand';
import { CHECK_STATE } from '../notifications/errorRecovery';
import type { SliceDeps } from '../../slice-types';
import { browserLendWrites } from './browserLendWrites';
import { lentOf } from './lentOf';
import type { BrowserLend, LoadLendsParams, TabLend } from './types';

type MergeParams = {
  readonly before: Readonly<Record<string, BrowserLend>>;
  readonly lends: ReadonlyArray<TabLend>;
};

const mergedOf = ({ before, lends }: MergeParams): Readonly<Record<string, BrowserLend>> => {
  const kept = Object.entries(before).filter(
    ([tabId, lend]) => lend.state === 'ended' || browserLendWrites.wasHeard({ tabId }),
  );
  const fresh = lends
    .filter((lend) => !browserLendWrites.wasHeard({ tabId: lend.tabId }))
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
    browserLendWrites.beginLoad();
    try {
      const lends = await invokeCommand<ReadonlyArray<TabLend>>('browser_tab_lends', {
        args: { sessionId },
      });
      if (!claimed.isCurrent()) {
        return;
      }
      const merged = mergedOf({ before: get().browserLends[sessionId] ?? {}, lends });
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

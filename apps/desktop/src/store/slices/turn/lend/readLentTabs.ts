import type { SessionId } from '@goodboy/types';
import { invokeCommand } from '../../../../shared/lib/invokeCommand';
import { CHECK_STATE } from '../../notifications/errorRecovery';
import type { TabLend } from '../../browser-lend/types';
import type { AppStore } from '../../../store';
import type { LentTabLine } from './lendGuard';

type Params = {
  readonly get: () => AppStore;
  readonly sessionId: SessionId;
};

const knownLendsOf = ({ get, sessionId }: Params): ReadonlyArray<LentTabLine> =>
  Object.values(get().browserLends[sessionId] ?? {})
    .filter((lend) => lend.state === 'lent')
    .map((lend) => ({ tabId: lend.tabId, origin: lend.origin, canAct: lend.canAct }));

export const readLentTabs = async ({
  get,
  sessionId,
}: Params): Promise<ReadonlyArray<LentTabLine>> => {
  try {
    const lends = await invokeCommand<ReadonlyArray<TabLend>>('browser_tab_lends', {
      args: { sessionId },
    });
    if (!Array.isArray(lends)) {
      return knownLendsOf({ get, sessionId });
    }
    return lends.map((lend) => ({ tabId: lend.tabId, origin: lend.origin, canAct: lend.canAct }));
  } catch (error) {
    await get().reportError({
      recovery: CHECK_STATE,
      title: "Couldn't read the lent tabs",
      error,
      sessionId,
    });
    return knownLendsOf({ get, sessionId });
  }
};

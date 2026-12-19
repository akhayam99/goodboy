import type { SessionId } from '@goodboy/types';
import { invokeCommand } from '../../../../shared/lib/invokeCommand';
import { hostOf } from '../../../../features/browser/hostOf';
import type { TabLend } from '../../browser-lend/types';
import type { AppStore } from '../../../store';
import type { LentTabLine } from './lendGuard';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

type TitleParams = Params & {
  readonly lend: TabLend;
};

const NO_LENDS: ReadonlyArray<TabLend> = [];

const tabTitleOf = ({ state, sessionId, lend }: TitleParams): string => {
  const live = state.browserLiveTabs[sessionId] ?? {};
  const rowId = Object.keys(live).find((candidate) => live[candidate] === lend.tabId);
  const row = (state.browserSessionTabs[sessionId] ?? []).find(
    (candidate) => candidate.id === rowId,
  );
  return row === undefined || row.title === '' ? hostOf({ url: lend.origin }) : row.title;
};

export const readLentTabs = async ({
  state,
  sessionId,
}: Params): Promise<ReadonlyArray<LentTabLine>> => {
  const lends = await invokeCommand<ReadonlyArray<TabLend>>('browser_tab_lends', {
    args: { sessionId },
  }).catch(() => NO_LENDS);
  if (!Array.isArray(lends)) {
    return [];
  }
  return lends.map((lend) => ({
    tabId: lend.tabId,
    origin: lend.origin,
    title: tabTitleOf({ state, sessionId, lend }),
  }));
};

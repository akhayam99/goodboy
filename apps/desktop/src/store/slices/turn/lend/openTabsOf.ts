import type { SessionId } from '@goodboy/types';
import { isWebUrl } from '../../../../features/browser/isWebUrl';
import type { AppStore } from '../../../store';
import type { OpenTabLine } from './lendGuard';

type Params = {
  readonly state: Pick<AppStore, 'browserSessionTabs' | 'browserLiveTabs'>;
  readonly sessionId: SessionId;
};

export const openTabsOf = ({ state, sessionId }: Params): ReadonlyArray<OpenTabLine> =>
  (state.browserSessionTabs[sessionId] ?? [])
    .filter((tab) => isWebUrl({ url: tab.url }))
    .map((tab) => ({
      tabId: state.browserLiveTabs[sessionId]?.[tab.id] ?? tab.id,
      host: new URL(tab.url).host,
    }));

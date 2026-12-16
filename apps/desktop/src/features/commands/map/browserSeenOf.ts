import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import type { ResolvedArgs } from '../resolvedArgs';
import { browserShownOf } from './browserShownOf';
import { seenTextOf } from './seenTextOf';

type StateParams = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

type ReadParams = {
  readonly seen: ResolvedArgs | undefined;
};

export const browserSeenOf = ({ state, sessionId }: StateParams): ResolvedArgs => {
  const shown = browserShownOf({ state, sessionId }).shown;
  return shown === null ? {} : { tabId: shown.tab.id };
};

export const seenTabIdOf = ({ seen }: ReadParams): string | null =>
  seenTextOf({ seen, name: 'tabId' });

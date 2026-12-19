import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../store';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly rowId: string;
};

export const selectIsTabLent = ({ state, sessionId, rowId }: Params): boolean => {
  const liveId = state.browserLiveTabs[sessionId]?.[rowId];
  return liveId !== undefined && state.browserLends[sessionId]?.[liveId]?.state === 'lent';
};

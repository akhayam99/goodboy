import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import type { AnswerRefresh } from '../answer';
import { trackerAsOfOf } from './trackerAsOfOf';

type Params = {
  readonly state: AppStore;
  readonly sessionId?: SessionId | null;
};

export const trackerRefreshOf = ({ state, sessionId = null }: Params): AnswerRefresh | null => {
  const workspaceId = state.currentWorkspaceId;
  if (workspaceId === null || trackerAsOfOf({ state }) === null) {
    return sessionId === null ? null : { kind: 'pullRequest', sessionId };
  }
  return { kind: 'tracker', workspaceId, sessionId };
};

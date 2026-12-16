import type { SessionId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import type { AnswerRefresh } from '../answer';
import { connectedTrackersOf } from './connectedTrackersOf';
import { trackerAsOfOf } from './trackerAsOfOf';

type Params = {
  readonly state: AppStore;
  readonly sessionIds?: ReadonlyArray<SessionId>;
};

export const trackerRefreshOf = ({ state, sessionIds = [] }: Params): AnswerRefresh | null => {
  const hasTracker = trackerAsOfOf({ state }) !== null || connectedTrackersOf({ state }).length > 0;
  const workspaceId = hasTracker ? state.currentWorkspaceId : null;
  return workspaceId === null && sessionIds.length === 0 ? null : { workspaceId, sessionIds };
};

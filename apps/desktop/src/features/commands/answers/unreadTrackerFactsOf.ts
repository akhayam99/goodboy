import { INBOX_SOURCE_NAME } from '../../inbox/inboxSourceName';
import type { AppStore } from '../../../store/store';
import type { AnswerFact } from '../answer';
import { connectedTrackersOf } from './connectedTrackersOf';

type Params = {
  readonly state: AppStore;
};

export const unreadTrackerFactsOf = ({ state }: Params): ReadonlyArray<AnswerFact> => {
  const workspaceId = state.currentWorkspaceId;
  const sources = workspaceId === null ? {} : (state.trackerSources[workspaceId] ?? {});
  return connectedTrackersOf({ state })
    .filter((provider) => sources[provider] === undefined)
    .map((provider) => ({ label: INBOX_SOURCE_NAME[provider], value: 'Not read yet' }));
};

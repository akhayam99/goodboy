import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId | null;
};

export const openWatchIdsOf = ({ state, workspaceId }: Params): ReadonlyArray<string> =>
  Object.values(state.voiceWatches)
    .filter((watch) => watch.state === 'waiting' && watch.workspaceId === workspaceId)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt))
    .map((watch) => watch.id);

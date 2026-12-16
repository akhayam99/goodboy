import type { AppStore } from '../../../../store/store';
import { activityOf } from '../activityOf';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly state: AppStore;
};

export const workspaceEntries = ({ state }: Params): ReadonlyArray<IndexEntry> =>
  state.workspaces
    .filter((workspace) => workspace.deletedAt == null && workspace.disconnectedAt == null)
    .map((workspace): IndexEntry => ({
      value: workspace.id,
      label: workspace.name,
      secondary: [workspace.slug],
      detail: null,
      sessionId: null,
      projectId: null,
      activityAt: activityOf({ iso: workspace.lastAccessedAt ?? workspace.updatedAt }),
      isCurrent: workspace.id === state.currentWorkspaceId,
    }));

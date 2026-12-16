import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId;
};

export const workspaceLabelOf = ({ state, workspaceId }: Params): string =>
  state.workspaces.find((workspace) => workspace.id === workspaceId)?.name ?? 'the workspace';

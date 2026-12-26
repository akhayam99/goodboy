import type { GitlabIntegrationBinding, WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId | null;
};

export const gitlabHostsOf = ({ state, workspaceId }: Params): ReadonlyArray<string> =>
  (workspaceId === null ? [] : (state.workspaceIntegrations[workspaceId] ?? []))
    .filter((binding): binding is GitlabIntegrationBinding => binding.provider === 'gitlab')
    .map((binding) => binding.config.host);

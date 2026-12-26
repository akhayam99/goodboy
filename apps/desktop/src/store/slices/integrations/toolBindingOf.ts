import type { WorkspaceId, WorkspaceIntegrationProvider } from '@goodboy/types';
import type { AppStore } from '../../store';
import type { KeyBinding } from './verifyKey';

type Params = {
  readonly state: Pick<AppStore, 'workspaceIntegrations'>;
  readonly workspaceId: WorkspaceId;
  readonly provider: WorkspaceIntegrationProvider;
};

export const toolBindingOf = ({ state, workspaceId, provider }: Params): KeyBinding | null =>
  (state.workspaceIntegrations[workspaceId] ?? [])
    .filter((binding): binding is KeyBinding => binding.provider !== 'github')
    .find((binding) => binding.provider === provider && binding.projectId === null) ?? null;

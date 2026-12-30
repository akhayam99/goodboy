import type { SlackIntegrationBinding, WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';

type Params = {
  readonly state: Pick<AppStore, 'workspaceIntegrations'>;
  readonly workspaceId: WorkspaceId;
};

export const slackBindingOf = ({ state, workspaceId }: Params): SlackIntegrationBinding | null =>
  state.workspaceIntegrations[workspaceId]?.find(
    (binding): binding is SlackIntegrationBinding => binding.provider === 'slack',
  ) ?? null;

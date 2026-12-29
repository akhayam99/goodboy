import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../store';
import { toolBindingOf } from './toolBindingOf';

type Params = {
  readonly state: Pick<AppStore, 'workspaceIntegrations'>;
  readonly workspaceId: WorkspaceId;
};

export const slackPersonOf = ({ state, workspaceId }: Params): string | null => {
  const binding = toolBindingOf({ state, workspaceId, provider: 'slack' });
  if (binding?.provider !== 'slack') {
    return null;
  }
  return `${binding.config.teamId}:${binding.config.userId}`;
};

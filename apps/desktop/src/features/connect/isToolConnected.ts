import type { WorkspaceId } from '@goodboy/types';
import type { IntegrationGlyphProvider } from '../../shared/components/IntegrationGlyph';
import type { AppStore } from '../../store/store';
import { toolBindingOf } from '../../store/slices/integrations/toolBindingOf';
import { isGithubConnected } from '../integrations/github/isGithubConnected';

type Params = {
  readonly state: Pick<
    AppStore,
    'workspaceIntegrations' | 'githubStatus' | 'githubWorkspaceStatus'
  >;
  readonly workspaceId: WorkspaceId;
  readonly tool: IntegrationGlyphProvider;
};

export const isToolConnected = ({ state, workspaceId, tool }: Params): boolean =>
  tool === 'github'
    ? isGithubConnected({
        statuses: [state.githubWorkspaceStatus[workspaceId], state.githubStatus],
      })
    : toolBindingOf({ state, workspaceId, provider: tool }) !== null;

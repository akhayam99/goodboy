import type { IntegrationCredentialId, WorkspaceId } from '@goodboy/types';
import type { IntegrationGlyphProvider } from '../../../shared/components/IntegrationGlyph';
import { integrationLabel } from '../../../shared/utils/integrationLabel';
import type { AppStore } from '../../../store/store';
import { isGithubConnected } from '../../integrations/github/isGithubConnected';

type Params = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId;
  readonly tool: IntegrationGlyphProvider;
};

export type IntegrationFacts = {
  readonly label: string;
  readonly isConnected: boolean;
  readonly credentialId: IntegrationCredentialId | null;
};

export const integrationFactsOf = ({ state, workspaceId, tool }: Params): IntegrationFacts => {
  const label = integrationLabel({ provider: tool });
  if (tool === 'github') {
    return {
      label,
      isConnected: isGithubConnected({ statuses: [state.githubStatus] }),
      credentialId: null,
    };
  }
  const binding = (state.workspaceIntegrations[workspaceId] ?? []).find(
    (candidate) => candidate.provider === tool && candidate.projectId === null,
  );
  return {
    label,
    isConnected: binding !== undefined,
    credentialId: binding === undefined ? null : binding.credentialId,
  };
};

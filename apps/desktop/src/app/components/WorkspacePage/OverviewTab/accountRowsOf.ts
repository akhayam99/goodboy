import type { GhTokenStatus, IntegrationBinding, IntegrationCredentialUsage } from '@goodboy/types';
import type { IntegrationGlyphProvider } from '../../../../shared/components/IntegrationGlyph';
import { joinFacts } from '../../../../shared/utils/joinFacts';
import { integrationLabel } from '../../../../shared/utils/integrationLabel';
import { toolAccountOf } from '../../../../features/connections/model/toolAccountOf';
import { workspaceBindingsOf } from '../../../../features/connections/model/workspaceBindingsOf';
import { isGithubConnected } from '../../../../features/integrations/github/isGithubConnected';
import { TOOL_ORDER } from '../../../../features/integrations/toolOrder';

export type AccountRow = {
  readonly provider: IntegrationGlyphProvider;
  readonly name: string;
  readonly detail: string;
};

type Params = {
  readonly workspaceName: string;
  readonly integrations: ReadonlyArray<IntegrationBinding>;
  readonly workspaceGithub: GhTokenStatus | null | undefined;
  readonly globalGithub: GhTokenStatus | null | undefined;
  readonly usage: IntegrationCredentialUsage;
};

const ALL_WORKSPACES = 'all workspaces';

export const accountRowsOf = ({
  workspaceName,
  integrations,
  workspaceGithub,
  globalGithub,
  usage,
}: Params): ReadonlyArray<AccountRow> => {
  const bindings = workspaceBindingsOf({ integrations });
  const differentKey = `A different key for ${workspaceName}`;
  return TOOL_ORDER.flatMap((provider): ReadonlyArray<AccountRow> => {
    const name = integrationLabel({ provider });
    if (provider === 'github') {
      if (workspaceGithub?.scoped === true && isGithubConnected({ statuses: [workspaceGithub] })) {
        return [
          { provider, name, detail: joinFacts({ facts: [workspaceGithub?.user, differentKey] }) },
        ];
      }
      if (isGithubConnected({ statuses: [globalGithub] })) {
        return [
          { provider, name, detail: joinFacts({ facts: [globalGithub?.user, ALL_WORKSPACES] }) },
        ];
      }
      return [];
    }
    const binding = bindings.find((candidate) => candidate.provider === provider);
    if (binding === undefined || binding.provider === 'github') {
      return [];
    }
    const isShared = (usage[binding.credentialId] ?? 0) > 1;
    return [
      {
        provider,
        name,
        detail: joinFacts({
          facts: [
            toolAccountOf({ binding }).who,
            isShared ? 'Shared with other workspaces' : differentKey,
          ],
        }),
      },
    ];
  });
};

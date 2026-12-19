import { useMemo } from 'react';
import type { Workspace } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { accountRowsOf, type AccountRow } from '../accountRowsOf';

type Params = {
  readonly workspace: Workspace;
};

export const useOverviewAccounts = ({ workspace }: Params): ReadonlyArray<AccountRow> => {
  const integrations = useAppStore((state) => state.workspaceIntegrations[workspace.id]);
  const workspaceGithub = useAppStore((state) => state.githubWorkspaceStatus[workspace.id]);
  const globalGithub = useAppStore((state) => state.githubStatus);
  const usage = useAppStore((state) => state.integrationCredentialUsage);
  return useMemo(
    () =>
      accountRowsOf({
        workspaceName: workspace.name,
        integrations: integrations ?? [],
        workspaceGithub,
        globalGithub,
        usage,
      }),
    [globalGithub, integrations, usage, workspace.name, workspaceGithub],
  );
};

import type { Workspace, WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../../store/store';
import type { KeyBinding } from '../../../../store/slices/integrations/verifyKey';
import { selectIntegrationKeyCheck } from '../../../../store/slices/integrations/selectIntegrationKeyCheck';

export type LostAccount = {
  readonly workspaceId: WorkspaceId;
  readonly workspaceName: string;
  readonly binding: KeyBinding;
  readonly isBack: boolean;
};

type Params = {
  readonly state: Pick<AppStore, 'workspaces' | 'workspaceIntegrations' | 'integrationKeyChecks'>;
};

type AccountParams = Params & {
  readonly workspace: Workspace;
};

const accountsIn = ({ state, workspace }: AccountParams): ReadonlyArray<LostAccount> =>
  (state.workspaceIntegrations[workspace.id] ?? []).flatMap((binding) =>
    binding.provider === 'github' || binding.projectId !== null
      ? []
      : [
          {
            workspaceId: workspace.id,
            workspaceName: workspace.name,
            binding,
            isBack:
              selectIntegrationKeyCheck({ state, credentialId: binding.credentialId })?.status ===
              'works',
          },
        ],
  );

export const lostAccountsOf = ({ state }: Params): ReadonlyArray<LostAccount> =>
  state.workspaces.flatMap((workspace) => accountsIn({ state, workspace }));

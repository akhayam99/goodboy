import type { WorkspaceId, WorkspaceIntegrationProvider } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { IntegrationKeyStatus } from '../../../../store/slices/integrations/state';
import { selectToolKeyCheck } from '../../../../store/slices/integrations/selectToolKeyCheck';
import { toolBindingOf } from '../../../../store/slices/integrations/toolBindingOf';
import type { KeyBinding } from '../../../../store/slices/integrations/verifyKey';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly tool: WorkspaceIntegrationProvider;
};

type Result = {
  readonly binding: KeyBinding | null;
  readonly status: IntegrationKeyStatus | null;
};

export const useToolBinding = ({ workspaceId, tool }: Params): Result => {
  const binding = useAppStore((state) => toolBindingOf({ state, workspaceId, provider: tool }));
  const status = useAppStore(
    (state) => selectToolKeyCheck({ state, workspaceId, tool })?.status ?? null,
  );
  return { binding, status };
};

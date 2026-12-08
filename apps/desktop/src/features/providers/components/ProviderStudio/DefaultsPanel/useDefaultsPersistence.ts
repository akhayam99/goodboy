import { useState } from 'react';
import { formatError } from '@goodboy/ui';
import type { AgentRole, RoleModelPreference, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import type { WorkspaceOverridesPatch } from '../../../../../store/slices/overrides/patchWorkspaceOverrides';

type Params = {
  readonly workspaceId: WorkspaceId;
};

type PersistParams = {
  readonly patch: WorkspaceOverridesPatch;
};

type PersistRoleModelParams = {
  readonly role: AgentRole;
  readonly preference: RoleModelPreference | null;
};

export const useDefaultsPersistence = ({ workspaceId }: Params) => {
  const patchWorkspaceOverrides = useAppStore((state) => state.patchWorkspaceOverrides);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentOverrides = () => useAppStore.getState().workspaceOverrides[workspaceId] ?? null;

  const persistOverrides = async ({ patch }: PersistParams) => {
    setBusy(true);
    setError(null);
    try {
      await patchWorkspaceOverrides({ workspaceId, patch });
    } catch (caught) {
      setError(formatError(caught));
    } finally {
      setBusy(false);
    }
  };

  const persistRoleModel = ({ role, preference }: PersistRoleModelParams) => {
    const roleModels = { ...(currentOverrides()?.roleModels ?? {}) };
    if (preference == null) {
      delete roleModels[role];
    }
    if (preference != null) {
      roleModels[role] = preference;
    }
    void persistOverrides({
      patch: { roleModels: Object.keys(roleModels).length > 0 ? roleModels : null },
    });
  };

  return { busy, error, persistOverrides, persistRoleModel };
};

import { writeWorkspaceSettings as writeWorkspaceSettingsRows } from '@goodboy/db/workspace-settings';
import type { ClaudePermissionMode, WorkspaceId, WorkspaceProfile } from '@goodboy/types';
import { announceDataChanged } from '../../../shared/lib/dataChanged';
import { tauriDatabase } from '../../../shared/lib/db';
import type { LatestOnly } from '../../runtime/state-writes/latestOnly';
import { CHECK_STATE } from '../notifications/errorRecovery';
import {
  mergeWorkspaceOverrides,
  type WorkspaceOverridesPatch,
} from '../overrides/patchWorkspaceOverrides';
import { announceWorkspaceChange } from '../settings/announceWorkspaceChange';
import type { GetFn, SetFn } from './types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly permissionReads: LatestOnly;
  readonly profileReads: LatestOnly;
};

type Setting = {
  readonly key: string;
  readonly value: string;
};

export type WorkspaceSettingsWriteInput = {
  readonly workspaceId: WorkspaceId;
  readonly overrides: WorkspaceOverridesPatch;
  readonly profile: WorkspaceProfile | null;
  readonly permissionMode: ClaudePermissionMode | null;
  readonly settings: ReadonlyArray<Setting>;
};

export const writeWorkspaceSettings =
  ({ set, get, permissionReads, profileReads }: Deps) =>
  async ({
    workspaceId,
    overrides,
    profile,
    permissionMode,
    settings,
  }: WorkspaceSettingsWriteInput): Promise<void> => {
    await writeWorkspaceSettingsRows({
      db: tauriDatabase,
      workspaceId,
      overrides,
      profile,
      permissionMode,
      settings,
    });
    permissionReads.cancel({ key: workspaceId });
    profileReads.cancel({ key: workspaceId });
    set((state) => ({
      workspaceOverrides: {
        ...state.workspaceOverrides,
        [workspaceId]: mergeWorkspaceOverrides({
          base: state.workspaceOverrides[workspaceId],
          patch: overrides,
        }),
      },
      workspaces: state.workspaces.map((workspace) =>
        workspace.id === workspaceId
          ? {
              ...workspace,
              ...(profile !== null && { profile }),
              ...(permissionMode !== null && { defaultPermissionMode: permissionMode }),
            }
          : workspace,
      ),
      settings: {
        ...state.settings,
        ...Object.fromEntries(settings.map(({ key, value }) => [key, value])),
      },
    }));
    if (Object.keys(overrides).length > 0) {
      announceWorkspaceChange({ get, workspaceId, key: 'overrides' });
    }
    if (profile !== null) {
      announceWorkspaceChange({ get, workspaceId, key: 'profile' });
    }
    if (permissionMode !== null) {
      announceWorkspaceChange({ get, workspaceId, key: 'permissionDefault' });
    }
    for (const { key } of settings) {
      announceDataChanged({ change: { kind: 'setting', key } }).catch((error: unknown) =>
        get().reportError({
          recovery: CHECK_STATE,
          title: "Couldn't tell the other windows about a saved setting",
          error,
          severity: 'warning',
          workspaceId,
        }),
      );
    }
  };

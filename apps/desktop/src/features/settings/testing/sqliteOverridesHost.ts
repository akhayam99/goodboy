import { getWorkspaceById } from '@goodboy/db';
import { writeWorkspaceSettings } from '@goodboy/db/workspace-settings';
import type { OverrideSettings, WorkspaceId } from '@goodboy/types';
import { storySqlite } from '../../../store/storyHarness';

type HostArgs = {
  readonly workspaceId: WorkspaceId;
  readonly patch: Partial<OverrideSettings>;
};

type RowParams = Pick<HostArgs, 'workspaceId'>;

const savedOverrides = async ({ workspaceId }: RowParams): Promise<OverrideSettings | null> =>
  (await getWorkspaceById({ db: storySqlite(), id: workspaceId }))?.overrides ?? null;

export const SQLITE_OVERRIDES_HOST = {
  get_workspace_overrides: savedOverrides,
  patch_workspace_overrides: async ({ workspaceId, patch }: HostArgs) => {
    await writeWorkspaceSettings({
      db: storySqlite(),
      workspaceId,
      overrides: patch,
      profile: null,
      permissionMode: null,
      settings: [],
    });
    return savedOverrides({ workspaceId });
  },
};

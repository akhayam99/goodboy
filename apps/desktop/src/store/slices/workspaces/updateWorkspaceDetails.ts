import {
  WORKSPACE_DESCRIPTION_MAX_LENGTH,
  brandId,
  type IsoDateTime,
  type Workspace,
  type WorkspaceAudience,
  type WorkspaceId,
} from '@goodboy/types';
import { setWorkspaceDetails } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import type { GetFn, SetFn } from './types';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly name: string;
  readonly description: string;
  readonly audience: WorkspaceAudience | null;
};

type WithoutIdentityParams = {
  readonly workspace: Workspace;
};

const withoutIdentity = ({ workspace }: WithoutIdentityParams): Workspace => ({
  id: workspace.id,
  name: workspace.name,
  slug: workspace.slug,
  overrides: workspace.overrides,
  createdAt: workspace.createdAt,
  updatedAt: workspace.updatedAt,
  ...(workspace.profile === undefined ? {} : { profile: workspace.profile }),
  ...(workspace.defaultPermissionMode === undefined
    ? {}
    : { defaultPermissionMode: workspace.defaultPermissionMode }),
  ...(workspace.deletedAt === undefined ? {} : { deletedAt: workspace.deletedAt }),
  ...(workspace.disconnectedAt === undefined ? {} : { disconnectedAt: workspace.disconnectedAt }),
  ...(workspace.lastAccessedAt === undefined ? {} : { lastAccessedAt: workspace.lastAccessedAt }),
});

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

export const updateWorkspaceDetails = ({ set, get }: Deps) => {
  const latest = createLatestOnly();
  return async ({ workspaceId, name, description, audience }: Params): Promise<Workspace> => {
    const workspace = get().workspaces.find((candidate) => candidate.id === workspaceId);
    if (workspace == null) {
      throw new Error(`workspace not found: ${workspaceId}`);
    }
    const trimmedName = name.trim();
    if (trimmedName === '') {
      throw new Error('give the workspace a name');
    }
    const trimmedDescription = description.trim();
    if (trimmedDescription.length > WORKSPACE_DESCRIPTION_MAX_LENGTH) {
      throw new Error(`keep it under ${WORKSPACE_DESCRIPTION_MAX_LENGTH} characters`);
    }
    const nextDescription = trimmedDescription === '' ? null : trimmedDescription;

    const claim = latest.claim({ key: workspaceId });
    await setWorkspaceDetails({
      db: tauriDatabase,
      id: workspaceId,
      name: trimmedName,
      description: nextDescription,
      audience,
    });
    if (!claim.isCurrent()) {
      return get().workspaces.find((candidate) => candidate.id === workspaceId) ?? workspace;
    }

    const updated: Workspace = {
      ...withoutIdentity({ workspace }),
      name: trimmedName,
      ...(nextDescription === null ? {} : { description: nextDescription }),
      ...(audience === null ? {} : { audience }),
      updatedAt: brandId<IsoDateTime>({ value: new Date().toISOString() }),
    };
    set((state) => ({
      workspaces: state.workspaces.map((candidate) =>
        candidate.id === workspaceId ? updated : candidate,
      ),
    }));
    return updated;
  };
};

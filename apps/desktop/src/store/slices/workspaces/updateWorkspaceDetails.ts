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
    const nextDescription = trimmedDescription === '' ? undefined : trimmedDescription;

    const claim = latest.claim({ key: workspaceId });
    await setWorkspaceDetails({
      db: tauriDatabase,
      id: workspaceId,
      name: trimmedName,
      description: nextDescription ?? null,
      audience,
    });
    if (!claim.isCurrent()) {
      return get().workspaces.find((candidate) => candidate.id === workspaceId) ?? workspace;
    }

    const current = get().workspaces.find((candidate) => candidate.id === workspaceId);
    if (current == null) {
      return workspace;
    }
    const updated: Workspace = {
      ...current,
      name: trimmedName,
      description: nextDescription,
      audience: audience ?? undefined,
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

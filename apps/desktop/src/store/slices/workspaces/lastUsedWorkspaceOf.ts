import type { Workspace } from '@goodboy/types';

type Params = {
  readonly workspaces: ReadonlyArray<Workspace>;
};

type UsedAtParams = {
  readonly workspace: Workspace;
};

const usedAt = ({ workspace }: UsedAtParams): number =>
  Date.parse(workspace.lastAccessedAt ?? workspace.updatedAt);

export const lastUsedWorkspaceOf = ({ workspaces }: Params): Workspace | null => {
  const [latest] = [...workspaces].sort(
    (left, right) => usedAt({ workspace: right }) - usedAt({ workspace: left }),
  );
  return latest ?? null;
};

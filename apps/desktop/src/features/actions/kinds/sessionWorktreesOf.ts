import type { SessionFacts } from './session';
import { folderNameOf } from '../../../shared/utils/nativePath/folderNameOf';

export type SessionWorktree = {
  readonly id: string;
  readonly name: string;
  readonly branch: string | null;
  readonly path: string;
};

type Params = {
  readonly facts: Pick<SessionFacts, 'mounts' | 'worktreePaths'>;
};

export const sessionWorktreesOf = ({ facts }: Params): ReadonlyArray<SessionWorktree> => {
  const mounted = facts.mounts
    .filter((mount) => mount.worktreePath !== '')
    .map((mount) => ({
      id: mount.mountId,
      name: mount.mountName,
      branch: mount.branch === '' ? null : mount.branch,
      path: mount.worktreePath,
    }));
  if (mounted.length > 0) {
    return mounted;
  }
  return facts.worktreePaths.map((path) => ({
    id: path,
    name: folderNameOf({ path }),
    branch: null,
    path,
  }));
};

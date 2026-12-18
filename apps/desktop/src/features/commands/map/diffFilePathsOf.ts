import type { SessionId } from '@goodboy/types';
import { selectDisplayedMount } from '../../../store/slices/project-mounts/selectors';
import type { AppStore } from '../../../store/store';
import { worktreeChangedFiles } from '../../worktree/worktree';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

export type DiffFilePaths =
  | {
      readonly isFound: true;
      readonly worktreePath: string;
      readonly paths: ReadonlyArray<string>;
    }
  | { readonly isFound: false; readonly reason: string };

export const diffFilePathsOf = async ({ state, sessionId }: Params): Promise<DiffFilePaths> => {
  const mount = selectDisplayedMount({ state, sessionId });
  if (mount === null) {
    return { isFound: false, reason: 'This session has no folder with changes.' };
  }
  try {
    const summary = await worktreeChangedFiles({
      worktreePath: mount.worktreePath,
      baseBranch: mount.baseBranch ?? null,
    });
    return { isFound: true, worktreePath: mount.worktreePath, paths: summary.paths };
  } catch {
    return { isFound: false, reason: "Couldn't read the changed files." };
  }
};

import { baseNameOf } from '@goodboy/types/helpers';
import { putBackFile } from '../../../features/worktree/putBackFile';
import { restoreFile, type FileVersion } from '../../../features/worktree/restoreFile';
import type { SliceDeps } from '../../slice-types';
import { refreshFolder } from './refreshFolder';
import { noteRestored } from './noteRestored';
import type { RestoreMountFileParams } from './types';
import { writeInFolder } from './writeInFolder';

type Params = SliceDeps & RestoreMountFileParams;

type VersionParams = {
  readonly version: FileVersion | null;
};

const REFUSED = {
  branchMoved: 'The folder is on another branch or commit now. Nothing was restored.',
  midOperation: 'A merge or a rebase is open in this folder. Finish it first.',
} as const;
const CHANGED_WHILE = 'The file changed at the same moment. Nothing was restored.';
const CHANGED_AFTER = 'You changed this file after the restore, so Undo would lose your change.';

const contentOf = ({ version }: VersionParams): string | null =>
  version === null ? null : `${version.mode}:${version.oid}`;

export const restoreMountFile = async ({
  set,
  get,
  sessionId,
  mountId,
  worktreePath,
  path,
  branch,
  head,
  baseBranch,
  base,
}: Params): Promise<boolean> => {
  const target = { sessionId, mountId, worktreePath };
  const outcome = await writeInFolder({
    get,
    ...target,
    write: () => restoreFile({ worktreePath, branch, head, baseBranch, path }),
  });
  if (outcome.kind === 'branchMoved' || outcome.kind === 'midOperation') {
    throw new Error(REFUSED[outcome.kind]);
  }
  if (outcome.kind === 'changedSince') {
    throw new Error(CHANGED_WHILE);
  }
  if (outcome.kind === 'sameAlready') {
    return false;
  }
  const { before, after } = outcome;
  get().undoable({
    title: `${baseNameOf({ path })} is back to ${base}`,
    message: 'Not committed yet.',
    undo: async () => {
      const back = await writeInFolder({
        get,
        ...target,
        write: () => putBackFile({ worktreePath, branch, path, before, after }),
      });
      if (back.kind === 'branchMoved' || back.kind === 'midOperation') {
        throw new Error(REFUSED[back.kind]);
      }
      if (back.kind !== 'restored') {
        throw new Error(CHANGED_AFTER);
      }
      await refreshFolder({ get, ...target });
      noteRestored({ set, mountId, path, restored: null });
      return true;
    },
  });
  await refreshFolder({ get, ...target });
  noteRestored({
    set,
    mountId,
    path,
    restored: { path, base, content: contentOf({ version: after }) },
  });
  return true;
};

import { baseNameOf } from '@goodboy/types/helpers';
import { putBackFile } from '../../../features/worktree/putBackFile';
import { restoreFile, type FileVersion } from '../../../features/worktree/restoreFile';
import type { SliceDeps } from '../../slice-types';
import { busyFolderLineOf } from './busyFolderLineOf';
import { refreshFolder } from './refreshFolder';
import type { RestoredFile } from './state';
import type { FolderTarget, RestoreMountFileParams } from './types';

type Params = SliceDeps & RestoreMountFileParams;

type NoteParams = Pick<SliceDeps, 'set'> &
  Pick<FolderTarget, 'mountId'> & {
    readonly path: string;
    readonly restored: RestoredFile | null;
  };

type VersionParams = {
  readonly version: FileVersion | null;
};

const CHANGED_WHILE = 'The file changed at the same moment. Nothing was restored.';
const CHANGED_AFTER = 'You changed this file after the restore, so Undo would lose your change.';

const contentOf = ({ version }: VersionParams): string | null =>
  version === null ? null : `${version.mode}:${version.oid}`;

const noteRestored = ({ set, mountId, path, restored }: NoteParams): void =>
  set((state) => ({
    mountRestoredFiles: {
      ...state.mountRestoredFiles,
      [mountId]: [
        ...(state.mountRestoredFiles[mountId] ?? []).filter((file) => file.path !== path),
        ...(restored === null ? [] : [restored]),
      ],
    },
  }));

export const restoreMountFile = async ({
  set,
  get,
  sessionId,
  mountId,
  worktreePath,
  path,
  baseBranch,
  base,
}: Params): Promise<boolean> => {
  const target = { sessionId, mountId, worktreePath };
  const write = await restoreFile({ worktreePath, baseBranch, path });
  if (write.kind === 'busy') {
    throw new Error(
      busyFolderLineOf({ holder: write.holder, sessionPhaseRuns: get().sessionPhaseRuns }),
    );
  }
  const { outcome } = write;
  if (outcome.kind === 'changedSince') {
    throw new Error(CHANGED_WHILE);
  }
  if (outcome.kind === 'sameAlready') {
    return false;
  }
  const { before, after } = outcome;
  noteRestored({
    set,
    mountId,
    path,
    restored: { path, base, content: contentOf({ version: after }) },
  });
  get().undoable({
    title: `${baseNameOf({ path })} is back to ${base}`,
    message: 'Not committed yet.',
    undo: async () => {
      const back = await putBackFile({ worktreePath, path, before, after });
      if (back.kind === 'busy') {
        throw new Error(
          busyFolderLineOf({ holder: back.holder, sessionPhaseRuns: get().sessionPhaseRuns }),
        );
      }
      if (back.outcome.kind !== 'restored') {
        throw new Error(CHANGED_AFTER);
      }
      noteRestored({ set, mountId, path, restored: null });
      await refreshFolder({ get, ...target });
      return true;
    },
  });
  await refreshFolder({ get, ...target });
  return true;
};

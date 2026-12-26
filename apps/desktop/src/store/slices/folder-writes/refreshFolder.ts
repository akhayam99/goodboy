import { refreshWorktreeStatuses } from '../../runtime/worktreeStatuses/cache';
import { raiseWorktreeFilesChanged } from '../../../shared/lib/worktreeFiles/raiseWorktreeFilesChanged';
import type { GetFn } from '../../slice-types';
import type { FolderTarget } from './types';

type Params = Omit<FolderTarget, 'mountId'> & {
  readonly get: GetFn;
  readonly mountId: FolderTarget['mountId'] | null;
};

export const refreshFolder = async ({
  get,
  sessionId,
  mountId,
  worktreePath,
}: Params): Promise<void> => {
  raiseWorktreeFilesChanged({ worktreePaths: [worktreePath] });
  await refreshWorktreeStatuses({ worktreePaths: [worktreePath] });
  if (mountId !== null && get().historyDrafts[mountId] !== undefined) {
    await get().loadHistoryDraft({ sessionId, mountId });
  }
};

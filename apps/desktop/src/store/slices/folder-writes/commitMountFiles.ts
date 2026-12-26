import { countNoun } from '../../../shared/utils/countNoun';
import { commitFiles } from '../../../features/worktree/commitFiles';
import { undoCommit } from '../../../features/worktree/undoCommit';
import type { SliceDeps } from '../../slice-types';
import { loadResolveCandidatesInto } from '../resolve/loadResolveCandidatesInto';
import { busyFolderLineOf } from './busyFolderLineOf';
import { refreshFolder } from './refreshFolder';
import type { CommitMountFilesParams, CommitMountResult, FolderTarget } from './types';

type Params = SliceDeps & CommitMountFilesParams;

type AfterParams = SliceDeps & FolderTarget;

type UndoParams = AfterParams & {
  readonly branch: string;
  readonly sha: string;
};

const BRANCH_MOVED = 'The branch moved. Read the list again. Nothing was committed.';
const MID_OPERATION = 'A merge or a rebase is open in this folder. Finish it first.';
const UNDO_REFUSED = {
  branchMoved: 'The branch moved after this commit, so Undo would lose what came after.',
  online: 'This commit is already online, so it can no longer be undone.',
} as const;

const refreshAfter = async ({ set, get, ...target }: AfterParams): Promise<void> => {
  await refreshFolder({ get, ...target });
  await loadResolveCandidatesInto({ set, sessionId: target.sessionId });
};

const undoOf = async ({ set, get, branch, sha, ...target }: UndoParams): Promise<boolean> => {
  const { worktreePath } = target;
  const write = await undoCommit({ worktreePath, branch, sha });
  if (write.kind === 'busy') {
    throw new Error(
      busyFolderLineOf({ holder: write.holder, sessionPhaseRuns: get().sessionPhaseRuns }),
    );
  }
  if (write.outcome.kind !== 'undone') {
    throw new Error(UNDO_REFUSED[write.outcome.kind]);
  }
  await refreshAfter({ set, get, ...target });
  return true;
};

export const commitMountFiles = async ({
  set,
  get,
  sessionId,
  mountId,
  worktreePath,
  branch,
  head,
  files,
  message,
}: Params): Promise<CommitMountResult> => {
  const target = { sessionId, mountId, worktreePath };
  const write = await commitFiles({ worktreePath, branch, head, files, message });
  if (write.kind === 'busy') {
    return {
      kind: 'blocked',
      reason: busyFolderLineOf({
        holder: write.holder,
        sessionPhaseRuns: get().sessionPhaseRuns,
      }),
    };
  }
  const { outcome } = write;
  switch (outcome.kind) {
    case 'committed': {
      get().undoable({
        title: `Committed ${countNoun({ count: files.length, one: 'file' })}`,
        message: message.split('\n')[0] ?? message,
        undo: () => undoOf({ set, get, ...target, branch, sha: outcome.sha }),
      });
      set((state) => ({
        commitPanelMountId: state.commitPanelMountId === mountId ? null : state.commitPanelMountId,
      }));
      await refreshAfter({ set, get, ...target });
      return { kind: 'committed' };
    }
    case 'filesChanged':
      return { kind: 'changed', paths: outcome.paths };
    case 'branchMoved':
      return { kind: 'blocked', reason: BRANCH_MOVED };
    case 'midOperation':
      return { kind: 'blocked', reason: MID_OPERATION };
    case 'refused':
      return { kind: 'refused', output: outcome.output };
    default: {
      const unexpected: never = outcome;
      return unexpected;
    }
  }
};

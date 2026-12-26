import type { MountId, SessionId, WorktreeStatus } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { useMountGitWork } from '../../../../../store/hooks/useMountGitWork';
import { usePendingRun } from '../../../../actions/pendingRun';
import { mountRunKeyOf } from '../../../../actions/mountRunKeyOf';
import { isRebasedBranchSettled } from '../../../../history/RebaseAllCard/rebaseAllBatchSettledOf';
import { rebaseAllBranchOf } from '../../../../history/RebaseAllCard/rebaseAllBranchOf';
import { branchRunWordOf, type BranchRunWord } from '../branchRunWordOf';

type Params = {
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly status: WorktreeStatus | null;
  readonly isBatchSettled: boolean;
};

const NO_FILES: ReadonlyArray<string> = [];

export const useBranchRunWord = ({
  sessionId,
  mountId,
  status,
  isBatchSettled,
}: Params): BranchRunWord | null => {
  const rebase = useAppStore((state) =>
    rebaseAllBranchOf({ run: state.rebaseAllRuns[sessionId] ?? null, mountId }),
  );
  const conflictFiles = useAppStore((state) => state.historyRuns[mountId]?.stop?.files ?? NO_FILES);
  const work = useMountGitWork({ sessionId, mountId });
  const run = usePendingRun({ key: mountRunKeyOf({ sessionId, mountId }) });
  return branchRunWordOf({
    rebase,
    isSettled: isRebasedBranchSettled({ status: status ?? undefined }),
    isRebaseStopped: status?.inProgress === 'rebase',
    isBatchSettled,
    work,
    run,
    conflictFiles,
  });
};

import { cn } from '@goodboy/ui';
import type { SessionId, WorktreeStatus } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { MountRowView } from '../../../../store/slices/project-mounts/mountRowModel';
import { branchPushFactsOf } from '../../../../shared/lib/branchPushState';
import { mainBehindOf, unmergedCount } from '../../../../shared/lib/gitStatus';
import { useMountRowMenu } from '../../../../features/session/hooks/useMountRowMenu';
import { MountRowMenuButton } from '../../../../features/session/components/MountRowMenuButton';
import { branchRowFactsOf } from '../../../../features/branch/branchRowFactsOf';
import { switchBranchMount } from '../../../../features/branch/switchBranchMount';
import { rebaseAllBranchOf } from '../../../../features/history/RebaseAllCard/rebaseAllBranchOf';
import { isRebasedBranchSettled } from '../../../../features/history/RebaseAllCard/rebaseAllBatchSettledOf';
import { mountRunKeyOf } from '../../../../features/actions/mountRunKeyOf';
import { usePendingRun } from '../../../../features/actions/hooks/usePendingRun';
import { useMountGitWork } from '../../../../store/hooks/useMountGitWork';
import { useTaskDropState } from '../../../../features/session/hooks/useTaskDropState';
import { TRAIL_SLOT } from '../../../../shared/components/trailingSlot';
import { BranchRowAnchors } from './BranchRowAnchors';
import { BranchRowLine } from './BranchRowLine';
import { branchRowChipOf } from './branchRowChipOf';
import { useWorktreeCheckRuns } from './useWorktreeCheckRuns';
import { useWorktreeRowState } from './useWorktreeRowState';

type Props = {
  readonly sessionId: SessionId;
  readonly row: MountRowView;
  readonly status: WorktreeStatus | null;
  readonly isShown: boolean;
  readonly isOpened: boolean;
  readonly isBatchSettled: boolean;
};

const NO_FILES: ReadonlyArray<string> = [];

export const WorktreeRow = ({
  sessionId,
  row,
  status,
  isShown,
  isOpened,
  isBatchSettled,
}: Props) => {
  const path = row.worktreePath ?? row.lastWorktreePath;
  const runs = useWorktreeCheckRuns({ sessionId, row });
  const behind = mainBehindOf({ status, isDone: row.isFinished });
  const conflicts =
    status === null || row.isFinished ? null : unmergedCount({ workingTree: status.workingTree });
  const facts = branchRowFactsOf({
    branch: row.branch,
    mountName: row.mountName,
    request: row.request,
    checks: runs,
    behind,
    conflicts,
    notPushed: row.isFinished ? 0 : branchPushFactsOf({ status }).toPush,
  });
  const rebase = useAppStore((state) =>
    rebaseAllBranchOf({ run: state.rebaseAllRuns[sessionId] ?? null, mountId: row.mountId }),
  );
  const work = useMountGitWork({ sessionId, mountId: row.mountId });
  const run = usePendingRun({ key: mountRunKeyOf({ sessionId, mountId: row.mountId }) });
  const conflictFiles = useAppStore(
    (state) => state.historyRuns[row.mountId]?.stop?.files ?? NO_FILES,
  );
  const chip = branchRowChipOf({
    signal: facts.signal,
    rebase,
    isSettled: isRebasedBranchSettled({ status: status ?? undefined }),
    isRebaseStopped: !row.isFinished && status?.inProgress === 'rebase',
    isBatchSettled,
    work,
    run,
    conflictFiles,
  });
  const state = useWorktreeRowState({ sessionId, row, status });
  const reason = chip === null ? state.reason : null;
  const menu = useMountRowMenu({
    sessionId,
    mountId: row.mountId,
    anchorKey: `mount-${row.mountId}`,
  });
  const isDropTarget = row.branch !== '' && row.isAttached && !row.isFinished;
  const dropState = useTaskDropState({ target: { projectId: row.projectId, branch: row.branch } });
  const isDragLive = isDropTarget && dropState !== 'idle';
  const select = () => {
    if (isOpened && isShown) {
      return;
    }
    if (path !== null) {
      void switchBranchMount({
        sessionId,
        mountId: row.mountId,
        worktreePath: path,
        mode: 'push',
      });
    }
  };

  return (
    <div
      data-row={`mount-${row.mountId}`}
      onContextMenu={menu.onContextMenu}
      onKeyDown={menu.onKeyDown}
      data-task-drop={isDropTarget ? 'branch' : undefined}
      data-task-project={isDropTarget ? row.projectId : undefined}
      data-task-branch={isDropTarget ? row.branch : undefined}
      data-worktree-open={isOpened ? '' : undefined}
      data-worktree-current={isOpened ? '' : undefined}
      className={cn(
        'flex min-w-0 flex-col rounded-md',
        isDragLive && dropState === 'over' && 'bg-selected',
        isDragLive && (dropState === 'dim' || dropState === 'refused') && 'opacity-50',
      )}
    >
      <div
        data-row-opened={isOpened ? '' : undefined}
        className="group/row relative flex min-w-0 items-center"
      >
        <BranchRowLine
          facts={facts}
          chip={chip}
          ariaLabel={[facts.label, reason].filter((part) => part !== null).join(', ')}
          reason={reason}
          isShown={isShown}
          onSelect={path === null ? undefined : select}
        />
        <span
          data-worktree-actions=""
          data-actions-at-rest={isOpened ? 'shown' : 'hidden'}
          className={cn(
            TRAIL_SLOT,
            'absolute inset-y-0 right-0 my-auto',
            !isOpened && 'row-actions',
          )}
        >
          <MountRowMenuButton
            target={menu.target}
            projectName={row.projectName}
            branch={facts.branch}
          />
        </span>
      </div>
      <BranchRowAnchors sessionId={sessionId} row={row} />
    </div>
  );
};

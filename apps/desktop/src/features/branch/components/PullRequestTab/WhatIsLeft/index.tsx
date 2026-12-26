import { useCallback, useEffect, useState } from 'react';
import { Button } from '@goodboy/ui';
import { Archive, GitBranch } from '@goodboy/ui/icons';
import { PULL_REQUEST_NOUNS } from '@goodboy/core/review-source';
import type { MountId, Session, SessionProjectMount } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import { resolveAfterMergeRule } from '../../../../../store/slices/branch-cleanup/resolveAfterMergeRule';
import { projectById } from '../../../../../store/slices/projects/projectIndex';
import { READ_FAILED } from '../../../../../store/slices/notifications/errorRecovery';
import { branchPlace } from '../../../../../store/slices/navigation/place';
import { useSeriesStrips } from '../../../../../shared/hooks/useSeriesStrips';
import { useTrackerMoveCheck } from '../../../../../shared/hooks/useTrackerMoveCheck';
import type { BranchControls } from '../../../hooks/useBranchControls';
import { MergeBoxPassing } from '../MergeBox/MergeBoxPassing';
import { DeletedLine } from './DeletedLine';
import { FolderRow, type FolderSize } from './FolderRow';
import { LeftRow } from './LeftRow';
import { TicketRow } from './TicketRow';
import { deletedBranchOf } from './deletedBranchOf';
import { hasOtherOpenBranchOf } from './hasOtherOpenBranchOf';
import { nextInSeriesOf } from './nextInSeriesOf';

type Props = {
  readonly session: Session;
  readonly mount: SessionProjectMount | null;
  readonly controls: BranchControls;
};

type FreedSize = {
  readonly mountId: MountId | null;
  readonly bytes: number;
};

const LABEL = 'What is left';

const DONE: ReadonlyArray<string> = ['Nothing. This branch is done.'];

export const WhatIsLeft = ({ session, mount, controls }: Props) => {
  const sessionId = session.id;
  const mountId = mount?.mountId ?? null;
  useTrackerMoveCheck({ sessionId });
  const moves = useAppStore((state) => state.trackerMoves[sessionId] ?? EMPTY_ARRAY);
  const deletedList = useAppStore(
    (state) => state.deletedBranches[session.workspaceId] ?? EMPTY_ARRAY,
  );
  const isDeletedUnread = useAppStore(
    (state) => state.deletedBranches[session.workspaceId] === undefined,
  );
  const reportError = useAppStore((state) => state.reportError);
  const loadDeletedBranches = useAppStore((state) => state.loadDeletedBranches);
  const hasOtherOpenBranch = useAppStore((state) =>
    hasOtherOpenBranchOf({ state, sessionId, mountId }),
  );
  const navigate = useAppStore((state) => state.navigate);
  const rule = useAppStore((state) =>
    resolveAfterMergeRule({
      projectRule:
        projectById(state.projects, mount?.projectId ?? null)?.overrides.afterMerge ?? null,
      workspaceRule: state.workspaceOverrides[session.workspaceId]?.afterMerge ?? null,
    }),
  );
  const strips = useSeriesStrips({ sessionId });
  const [freed, setFreed] = useState<FreedSize | null>(null);
  const onSize = useCallback(({ bytes }: FolderSize) => setFreed({ mountId, bytes }), [mountId]);
  useEffect(() => {
    if (isDeletedUnread) {
      loadDeletedBranches({ workspaceId: session.workspaceId }).catch((error: unknown) =>
        reportError({ recovery: READ_FAILED, title: "Couldn't read the deleted branches", error }),
      );
    }
  }, [isDeletedUnread, loadDeletedBranches, reportError, session.workspaceId]);

  const isAttached = mount !== null && mount.isAttached;
  const folder = controls.byStep.get('removeWorktree') ?? null;
  const archive = hasOtherOpenBranch ? null : (controls.byStep.get('archiveSession') ?? null);
  const next = nextInSeriesOf({ strips, mountId });
  const deleted =
    isAttached || mount === null
      ? null
      : deletedBranchOf({
          deleted: deletedList,
          sessionId,
          projectId: mount.projectId,
          branch: mount.branch,
        });
  const nextPath = useAppStore(
    (state) =>
      (state.sessionProjectMounts[sessionId] ?? []).find(
        (candidate) => next !== null && candidate.mountId === next.mountId,
      )?.worktreePath ?? null,
  );
  const hasFolderRow = isAttached && folder !== null;
  const hasNextRow = next !== null && nextPath !== null;
  const isFolderMissing = deleted !== null && deleted.restoredAt !== null;
  const isEmpty = !hasFolderRow && !hasNextRow && moves.length === 0 && archive === null;
  const nextNumber =
    next === null
      ? ''
      : `${PULL_REQUEST_NOUNS[next.provider ?? 'github'].numberPrefix}${next.number ?? ''}`;

  return (
    <section aria-label={LABEL} className="@container flex min-w-0 flex-col gap-tight">
      <h2 className="text-ui text-muted-foreground">{LABEL}</h2>
      {isEmpty && isFolderMissing ? null : (
        <div className="flex min-w-0 flex-col rounded-lg border border-border-soft bg-subtle p-1">
          {isEmpty ? (
            <MergeBoxPassing passing={DONE} />
          ) : (
            <ul className="flex min-w-0 flex-col">
              {hasFolderRow && (
                <FolderRow
                  action={folder}
                  controls={controls}
                  worktreePath={mount.worktreePath}
                  isOriginGoing={rule === 'local-and-origin'}
                  onSize={onSize}
                />
              )}
              {moves.map((move) => (
                <TicketRow key={move.key} sessionId={sessionId} move={move} />
              ))}
              {hasNextRow && (
                <LeftRow icon={GitBranch} title={`${nextNumber} comes next`} detail={next.label}>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      navigate({ to: branchPlace({ sessionId, mountPath: nextPath, tab: 'pr' }) })
                    }
                  >
                    {`Open ${nextNumber}`}
                  </Button>
                </LeftRow>
              )}
              {archive !== null && (
                <LeftRow
                  icon={Archive}
                  title="No other branch of this session is open"
                  detail="An archived session keeps its runs and comes back with Undo"
                >
                  <Button
                    size="sm"
                    variant="secondary"
                    isBusy={archive.isBusy}
                    onClick={() => controls.press(archive)}
                  >
                    Archive session
                  </Button>
                </LeftRow>
              )}
            </ul>
          )}
        </div>
      )}
      {deleted !== null && mountId !== null && (
        <DeletedLine
          sessionId={sessionId}
          mountId={mountId}
          deleted={deleted}
          freedBytes={freed?.mountId === mountId ? freed.bytes : null}
          isAutomatic={rule !== 'ask'}
        />
      )}
    </section>
  );
};

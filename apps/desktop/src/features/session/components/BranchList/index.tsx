import { useMemo, useState } from 'react';
import { Button, ListGrid, SectionLabel } from '@goodboy/ui';
import type { MountId, Session } from '@goodboy/types';
import { useAppStore, useMountDiffStats } from '../../../../store';
import type { MountRowView } from '../../../../store/slices/project-mounts/mountRowModel';
import { NAMES } from '../../../../shared/utils/names';
import { useHeldSlots } from '../../../../shared/hooks/useHeldSlots';
import type { PointerHold } from '../../../../shared/hooks/usePointerHold';
import { useRegionName } from '../../../../shared/hooks/useRegionName';
import { RebaseAllCard } from '../../../history/RebaseAllCard';
import { rebaseAllBatchSettledOf } from '../../../history/RebaseAllCard/rebaseAllBatchSettledOf';
import type { RetryMountReadParams } from '../../../../shared/lib/mountReadOf';
import { AlsoInNotices } from '../SessionOverviewPane/AlsoInNotices';
import { MountProjectAction } from '../SessionOverviewPane/ProjectMountRows/MountProjectAction';
import type { OverviewNoticesView } from '../SessionOverviewPane/useOverviewNotices';
import { sectionHoldOf } from '../SessionOverviewPane/sectionHoldOf';
import { BRANCH_LIST_COLUMNS } from './branchListColumns';
import { BranchListContext, type BranchListContextValue } from './BranchListContext';
import { branchListOf } from './branchListOf';
import { BranchRow } from './BranchRow';
import { FailedReads } from './FailedReads';
import { MergedBranchesFoot } from './MergedBranchesFoot';
import { NewBranchButton } from './NewBranchButton';
import { ProjectPopovers } from './ProjectPopovers';
import type { BranchBoardView } from './useBranchBoard';

type Props = {
  readonly session: Session;
  readonly view: BranchBoardView;
  readonly mountRows: ReadonlyArray<MountRowView>;
  readonly statusOf: OverviewNoticesView['statusOf'];
  readonly isRebaseInNext: boolean;
  readonly failedMountIds: ReadonlySet<MountId>;
  readonly retryingMountIds: ReadonlySet<MountId>;
  readonly onRetryRead: (params: RetryMountReadParams) => void;
  readonly hold: PointerHold;
};

export const BranchList = ({
  session,
  view,
  mountRows,
  statusOf,
  isRebaseInNext,
  failedMountIds,
  retryingMountIds,
  onRetryRead,
  hold,
}: Props) => {
  const regionName = useRegionName({ name: NAMES.branches });
  const sessionId = session.id;
  const isArchived = session.archivedAt != null;
  const { board, entryByRowId, newRowIds } = view;
  const [isAll, setIsAll] = useState(false);
  const diffStatByPath = useMountDiffStats(sessionId);
  const list = useMemo(
    () => branchListOf({ board, entryByRowId, isAll }),
    [board, entryByRowId, isAll],
  );
  const { slots } = useHeldSlots({
    items: list.items,
    keyOf: ({ item }) => item.id,
    mode: sectionHoldOf({ hold, section: 'branches' }),
  });
  const mergedMountIds = useMemo(
    () => new Set(board.rows.filter((row) => row.isMerged).map((row) => row.id)),
    [board.rows],
  );
  const branchByMountId = useMemo(
    () => new Map([...entryByRowId].map(([id, entry]) => [id, entry.fact.branch])),
    [entryByRowId],
  );
  const closedByMountId = useMemo(
    () =>
      new Map<string, MountRowView>(
        mountRows.filter((row) => !row.isAttached).map((row) => [row.mountId, row]),
      ),
    [mountRows],
  );
  const rebaseRun = useAppStore((state) => state.rebaseAllRuns[sessionId] ?? null);
  const isBatchSettled = rebaseAllBatchSettledOf({
    run: rebaseRun,
    statusOf: ({ mountId }) => {
      const row = mountRows.find((candidate) => candidate.mountId === mountId);
      return row === undefined ? null : statusOf({ row });
    },
  });
  const value = useMemo<BranchListContextValue>(
    () => ({ session, newRowIds, isBatchSettled, diffStatByPath }),
    [diffStatByPath, isBatchSettled, newRowIds, session],
  );
  return (
    <section
      aria-label={regionName}
      data-overview-section="branches"
      {...hold.handlers}
      className="relative flex min-w-0 flex-col gap-1"
    >
      <div className="flex h-7 min-w-0 items-center justify-between gap-tight">
        <SectionLabel label={NAMES.branches} headingLevel={2} />
        {isArchived ? null : (
          <div className="flex shrink-0 items-center gap-default">
            <NewBranchButton sessionId={sessionId} />
            <MountProjectAction sessionId={sessionId} workspaceId={session.workspaceId} />
          </div>
        )}
      </div>
      <ProjectPopovers sessionId={sessionId} />
      {isArchived ? null : <RebaseAllCard sessionId={sessionId} isOffered={!isRebaseInNext} />}
      <FailedReads
        failedMountIds={failedMountIds}
        retryingMountIds={retryingMountIds}
        branchByMountId={branchByMountId}
        onRetry={onRetryRead}
      />
      {slots.length === 0 ? null : (
        <BranchListContext.Provider value={value}>
          <ListGrid label={NAMES.branches} columns={BRANCH_LIST_COLUMNS}>
            {slots.map(({ item, isGone }) => (
              <BranchRow
                key={item.id}
                item={item}
                closed={closedByMountId.get(item.id) ?? null}
                isGone={isGone}
              />
            ))}
          </ListGrid>
        </BranchListContext.Provider>
      )}
      <div className="flex min-w-0 items-center justify-between gap-default empty:hidden">
        {list.isFoldable ? (
          <Button
            size="sm"
            variant="quiet"
            isFlush
            aria-expanded={isAll}
            onClick={() => setIsAll((wasAll) => !wasAll)}
          >
            {isAll ? 'Show fewer' : `Show ${list.hiddenCount} more`}
          </Button>
        ) : null}
        {isArchived ? null : (
          <MergedBranchesFoot sessionId={sessionId} mergedMountIds={mergedMountIds} />
        )}
      </div>
      {isArchived ? null : <AlsoInNotices sessionId={sessionId} rows={mountRows} />}
    </section>
  );
};

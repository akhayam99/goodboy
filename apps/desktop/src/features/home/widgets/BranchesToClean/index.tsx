import { useEffect, useMemo } from 'react';
import { Button } from '@goodboy/ui';
import { useShallow } from 'zustand/react/shallow';
import type { ProjectId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { openStorage } from '../../../storage/openStorage';
import { HOME_WIDGETS, type WidgetSize } from '../../grid/homeWidgets';
import type { HomeFacts } from '../../hooks/useHomeFacts';
import { branchesToCleanOf } from '../../reads/branchesToCleanOf';
import { EmptyLine } from '../../WidgetCard/EmptyLine';
import { FactRow } from '../../WidgetCard/FactRow';
import { HeroNumber } from '../../WidgetCard/HeroNumber';
import { WidgetCard } from '../../WidgetCard';
import { WidgetSkeleton } from '../../WidgetCard/WidgetSkeleton';

type Props = {
  readonly facts: HomeFacts;
  readonly size: WidgetSize;
};

const REVIEW_VERB = 'Review branches';

const RESCAN_KEY = 'rescan-branches';

export const BranchesToClean = ({ facts, size }: Props) => {
  const projectIds = useAppStore(
    useShallow((state) =>
      state.projects
        .filter(
          (project) =>
            project.workspaceId === facts.workspaceId &&
            project.kind === 'repo' &&
            project.disconnectedAt == null,
        )
        .map((project) => project.id),
    ),
  );
  const entries = useAppStore(useShallow((state) => projectIds.map((id) => state.branchScans[id])));
  const { pendingKeys, run } = usePendingAction({ workspaceId: facts.workspaceId });
  const projectKey = projectIds.join('/');
  useEffect(() => {
    const unscanned: ReadonlyArray<ProjectId> = projectIds.filter(
      (id) => useAppStore.getState().branchScans[id] === undefined,
    );
    if (unscanned.length > 0) {
      void useAppStore.getState().loadProjectBranches({ projectIds: unscanned });
    }
  }, [projectKey, projectIds]);
  const result = useMemo(() => {
    const scans = Object.fromEntries(
      projectIds.flatMap((id, index) => {
        const entry = entries[index];
        return entry === undefined ? [] : [[id, entry] as const];
      }),
    );
    return branchesToCleanOf({ projectIds, scans, now: Date.now() });
  }, [projectIds, entries]);
  const hasProjects = projectIds.length > 0;
  const open = (): void =>
    openStorage({ filter: 'review', scope: { kind: 'workspace', id: facts.workspaceId } });
  return (
    <WidgetCard
      id="branchesToClean"
      title={HOME_WIDGETS.branchesToClean.title}
      icon={CONCEPT_ICONS.branch}
      count={result.safeCount}
      footer={
        result.safeCount + result.needsLookCount === 0 ? undefined : (
          <Button
            size="xs"
            variant="quiet"
            intent={actionIntentOf({ verb: REVIEW_VERB })}
            isFlush
            onClick={open}
          >
            {REVIEW_VERB}
          </Button>
        )
      }
    >
      {facts.isLoading || (hasProjects && result.isScanning && result.scannedCount === 0) ? (
        <WidgetSkeleton label="Scanning your branches" />
      ) : !hasProjects ? (
        <EmptyLine text="No repository connected." />
      ) : result.failedCount > 0 && result.scannedCount === 0 ? (
        <EmptyLine
          text="Couldn't scan your branches."
          action={
            <Button
              size="xs"
              variant="quiet"
              isFlush
              isBusy={pendingKeys.has(RESCAN_KEY)}
              onClick={() =>
                void run({
                  key: RESCAN_KEY,
                  failureTitle: "Couldn't scan your branches",
                  task: () => useAppStore.getState().loadProjectBranches({ projectIds }),
                })
              }
            >
              Try again
            </Button>
          }
        />
      ) : result.safeCount + result.needsLookCount === 0 ? (
        <EmptyLine text="Nothing to clean right now." />
      ) : size === 'S' ? (
        <HeroNumber value={String(result.safeCount)} unit="safe" />
      ) : (
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-tight">
          <HeroNumber value={String(result.safeCount)} unit="safe to delete" />
          {result.needsLookCount > 0 ? (
            <ul className="flex min-w-0 flex-col">
              <FactRow label="Need a look" value={String(result.needsLookCount)} />
            </ul>
          ) : null}
        </div>
      )}
    </WidgetCard>
  );
};

import { useEffect, useMemo } from 'react';
import { Button } from '@goodboy/ui';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../store';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { liveTerminalsByFolder } from '../../../storage/liveTerminalsByFolder';
import { openStorage } from '../../../storage/openStorage';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { formatBytes } from '../../../../shared/utils/formatBytes';
import { suggestAfterDaysOf } from '../../../../store/slices/storage/storageSettings';
import { HOME_WIDGETS, type WidgetSize } from '../../grid/homeWidgets';
import type { HomeFacts } from '../../hooks/useHomeFacts';
import { spaceFactsOf } from '../../reads/spaceFactsOf';
import { EmptyLine } from '../../WidgetCard/EmptyLine';
import { FactRow } from '../../WidgetCard/FactRow';
import { HeroNumber } from '../../WidgetCard/HeroNumber';
import { WidgetCard } from '../../WidgetCard';
import { WidgetSkeleton } from '../../WidgetCard/WidgetSkeleton';
import { READ_FAILED } from '../../../../store/slices/notifications/errorRecovery';

type Props = {
  readonly facts: HomeFacts;
  readonly size: WidgetSize;
};

const REVIEW_VERB = 'Review storage';

const measureStorage = (): void => {
  const state = useAppStore.getState();
  void state
    .loadStorage()
    .catch((error: unknown) =>
      state.reportError({ recovery: READ_FAILED, title: "Couldn't measure your worktrees", error }),
    );
};

export const SpaceUsed = ({ facts, size }: Props) => {
  const storage = useAppStore(
    useShallow((state) => ({
      folders: state.storageFolders,
      roots: state.storageRoots,
      settings: state.settings,
      tabs: state.terminalTabs,
      isLoading: state.storageStatsLoading,
      error: state.storageStatsError,
      hasStats: state.storageStats !== null,
    })),
  );
  const space = useMemo(
    () =>
      spaceFactsOf({
        folders: storage.folders,
        roots: storage.roots,
        workspaceId: facts.workspaceId,
        now: Date.now(),
        suggestAfterDays: suggestAfterDaysOf({ settings: storage.settings }),
        terminals: liveTerminalsByFolder({ folders: storage.folders, tabs: storage.tabs }),
      }),
    [facts.workspaceId, storage],
  );
  const isEmpty = storage.folders.length === 0;
  const isUnmeasured = !storage.hasStats && storage.error === null;
  useEffect(() => {
    const state = useAppStore.getState();
    if (
      state.storageStats === null &&
      !state.storageStatsLoading &&
      state.storageStatsError === null
    ) {
      measureStorage();
    }
  }, []);
  const open = (): void =>
    openStorage({ filter: 'review', scope: { kind: 'workspace', id: facts.workspaceId } });
  return (
    <WidgetCard
      id="spaceUsed"
      title={HOME_WIDGETS.spaceUsed.title}
      icon={CONCEPT_ICONS.storage}
      footer={
        isEmpty || facts.isLoading ? undefined : (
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
      {facts.isLoading || isUnmeasured || (storage.isLoading && isEmpty) ? (
        <WidgetSkeleton label="Measuring your workspace" />
      ) : !storage.hasStats && storage.error !== null ? (
        <EmptyLine
          text="Couldn't measure your worktrees."
          action={
            <Button size="xs" variant="quiet" isFlush onClick={measureStorage}>
              Retry
            </Button>
          }
        />
      ) : isEmpty ? (
        <EmptyLine text="No worktree to measure yet." />
      ) : size === 'S' ? (
        <HeroNumber value={formatBytes({ bytes: space.totalBytes })} unit="used" />
      ) : (
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-tight">
          <HeroNumber value={formatBytes({ bytes: space.totalBytes })} unit="in worktrees" />
          <ul className="flex min-w-0 flex-col">
            <FactRow
              label="You can free"
              value={
                space.freeableCount === 0
                  ? 'Nothing right now'
                  : `${formatBytes({ bytes: space.freeableBytes })} in ${space.freeableCount}`
              }
            />
            {space.unmeasuredCount > 0 ? (
              <FactRow label="Measuring" value={`${space.unmeasuredCount} left`} />
            ) : null}
          </ul>
        </div>
      )}
    </WidgetCard>
  );
};

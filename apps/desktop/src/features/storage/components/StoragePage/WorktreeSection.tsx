import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Band,
  ICON_SIZE,
  SectionHeader,
  SegmentedTabs,
  SelectionMarquee,
  type SegmentedTabOption,
  appScrollIntoView,
} from '@goodboy/ui';
import { useAppStore, useWorkspaces } from '../../../../store';
import {
  isStorageFolderSuggested,
  storageFolderStatus,
} from '../../../../store/slices/storage/classifyStorageFolder';
import type { StorageFilter, StorageScope } from '../../../../store/slices/storage/types';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { useListSelection } from '../../../../shared/hooks/useListSelection';
import { groupStorageFolders } from '../../groupStorageFolders';
import { useStorageSummary } from '../../hooks/useStorageSummary';
import { BulkRemoveBar } from './BulkRemoveBar';
import { ScanRepositoryRow } from './ScanRepositoryRow';
import { StorageOutcomeNotice } from './StorageOutcomeNotice';
import { StorageSuggestAfterRow } from './StorageSuggestAfterRow';
import { WorktreeColumns } from './WorktreeColumns';
import { WorktreeGroup } from './WorktreeGroup';
import { WorktreePlaceRow } from './WorktreePlaceRow';
import { WorktreeRemoveButton } from './WorktreeRemoveButton';
import type { ToggleFolderParams } from './types';

const EMPTY_COPY = {
  review: 'Nothing to review. Every folder created here is in use or kept.',
  'in-use': 'No worktree folder is in use right now.',
  kept: "You aren't keeping any folder.",
} as const satisfies Record<StorageFilter, string>;

const FolderIcon = CONCEPT_ICONS.worktree;

type BadgeParams = {
  readonly count: number;
};

const badgeOf = ({ count }: BadgeParams): { readonly badge?: number } =>
  count > 0 ? { badge: count } : {};

type Props = {
  readonly scope: StorageScope;
};

export const WorktreeSection = ({ scope }: Props) => {
  const folders = useAppStore((state) => state.storageFolders);
  const roots = useAppStore((state) => state.storageRoots);
  const focus = useAppStore((state) => state.storageFocus);
  const focusStorage = useAppStore((state) => state.focusStorage);
  const workspaces = useWorkspaces();
  const workspaceName =
    scope.kind === 'workspace'
      ? (workspaces.find((workspace) => workspace.id === scope.id)?.name ?? null)
      : null;
  const { summary, suggestAfterDays, terminals, now } = useStorageSummary({ scope });
  const [filter, setFilter] = useState<StorageFilter>(focus?.filter ?? 'review');
  const [isConfirming, setIsConfirming] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (focus === null || focus.section === 'cleanup') {
      return;
    }
    setFilter(focus.filter ?? 'review');
    appScrollIntoView({
      element: sectionRef.current,
      behavior: 'smooth',
      block: 'start',
    });
    focusStorage(null);
  }, [focus, focusStorage]);

  const groups = useMemo(
    () => groupStorageFolders({ folders, roots, filter, scope, now }),
    [folders, roots, filter, scope, now],
  );
  const options: ReadonlyArray<SegmentedTabOption<StorageFilter>> = [
    { value: 'review', label: 'To review', ...badgeOf({ count: summary.review.count }) },
    { value: 'in-use', label: 'In use', ...badgeOf({ count: summary.inUse.count }) },
    { value: 'kept', label: 'Kept', ...badgeOf({ count: summary.kept.count }) },
  ];
  const suggested = groups
    .flatMap((group) => group.folders)
    .filter((folder) =>
      isStorageFolderSuggested({
        folder,
        now,
        suggestAfterDays,
        liveTerminals: terminals.get(folder.path)?.length ?? 0,
      }),
    );

  const selectable = useMemo(
    () =>
      groups
        .flatMap((group) => group.folders)
        .filter(
          (folder) =>
            storageFolderStatus({
              folder,
              liveTerminals: terminals.get(folder.path)?.length ?? 0,
            }) === 'safe',
        )
        .map((folder) => folder.path),
    [groups, terminals],
  );

  const selection = useListSelection<string>({
    orderedIds: selectable,
    containerRef: sectionRef,
    isEnabled: filter === 'review',
    onDelete: () => setIsConfirming(true),
  });
  const { clear, selectAll: selectEvery, selectIds, selectRange, toggle } = selection;
  const selected: ReadonlySet<string> = useMemo(
    () => new Set(selection.selectedIds),
    [selection.selectedIds],
  );

  useEffect(() => {
    if (!selection.hasSelection) {
      setIsConfirming(false);
    }
  }, [selection.hasSelection]);

  const clearSelection = useCallback(() => {
    clear();
    setIsConfirming(false);
  }, [clear]);

  const onFilter = (next: StorageFilter) => {
    clearSelection();
    setFilter(next);
  };

  const onToggle = ({ path, isRange = false }: ToggleFolderParams) => {
    setIsConfirming(false);
    if (isRange) {
      selectRange(path);
      return;
    }
    toggle(path);
  };

  const selectAll = useCallback(() => {
    setIsConfirming(false);
    selectEvery();
  }, [selectEvery]);

  return (
    <section
      ref={sectionRef}
      id="storage-worktrees"
      aria-label="Worktrees"
      {...selection.containerProps}
      className="group/select-list relative flex flex-col gap-2"
    >
      <SectionHeader
        label="Worktrees"
        icon={<FolderIcon size={ICON_SIZE.row} aria-hidden />}
        meta={
          filter === 'review' && suggested.length > 0 ? (
            <span className="text-meta text-muted-foreground">
              {suggested.length} safe to remove
            </span>
          ) : undefined
        }
        hint={
          filter === 'review' && suggested.length === 0
            ? `No clean folder has been idle for over ${suggestAfterDays} days.`
            : `Idle for over ${suggestAfterDays} days.`
        }
        action={
          <div className="flex items-center gap-2">
            <SegmentedTabs
              ariaLabel="Worktree folders"
              size="sm"
              options={options}
              value={filter}
              onChange={onFilter}
            />
            {filter === 'review' && selected.size === 0 && suggested.length > 0 ? (
              <WorktreeRemoveButton
                suggested={suggested}
                onStart={() => {
                  selectIds(
                    suggested.map((folder) => folder.path),
                    'replace',
                  );
                  setIsConfirming(true);
                }}
              />
            ) : null}
          </div>
        }
      />
      <StorageOutcomeNotice />
      <Band variant="card">
        {groups.length === 0 ? (
          <p className="px-2 py-2 text-meta text-muted-foreground">{EMPTY_COPY[filter]}</p>
        ) : (
          <div className="@container flex flex-col">
            <WorktreeColumns />
            {groups.map((group) => (
              <WorktreeGroup
                key={group.root.repoRoot}
                group={group}
                now={now}
                suggestAfterDays={suggestAfterDays}
                selected={selected}
                terminals={terminals}
                onToggle={onToggle}
              />
            ))}
          </div>
        )}
        <ScanRepositoryRow />
        <WorktreePlaceRow />
        <StorageSuggestAfterRow />
      </Band>
      {filter === 'review' ? (
        <BulkRemoveBar
          workspaceName={workspaceName}
          selected={selected}
          total={selectable.length}
          isConfirming={isConfirming}
          onArm={() => setIsConfirming(true)}
          onCancel={() => setIsConfirming(false)}
          onClear={clearSelection}
          onSelectAll={selectAll}
          onDone={clearSelection}
        />
      ) : null}
      <SelectionMarquee rect={selection.lassoRect} />
    </section>
  );
};

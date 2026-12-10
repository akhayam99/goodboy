import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Band,
  Button,
  cn,
  ICON_SIZE,
  SectionHeader,
  SegmentedTabs,
  SelectionMarquee,
  STRIPED_BLOCK_LIST,
  STRIPED_MIN_ROWS,
  type SegmentedTabOption,
} from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import {
  isStorageArtifactSuggested,
  storageArtifactFilter,
} from '../../../../store/slices/storage/classifyStorageArtifact';
import type { ArtifactId } from '@goodboy/types';
import type { StorageArtifactFilter, StorageScope } from '../../../../store/slices/storage/types';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { useListSelection } from '../../../../shared/hooks/useListSelection';
import { formatBytes } from '../../../../shared/utils/formatBytes';
import { pluralize } from '../../../../shared/utils/pluralize';
import { storageOwnerMatchesScope } from '../../storageOwnerMatchesScope';
import { useStorageSummary } from '../../hooks/useStorageSummary';
import { ArtifactBulkDeleteBar } from './ArtifactBulkDeleteBar';
import { ArtifactColumns } from './ArtifactColumns';
import { ArtifactRow } from './ArtifactRow';
import type { ToggleArtifactParams } from './types';

const VISIBLE_ROWS = 8;

const EMPTY_COPY = {
  review: 'Nothing to review. Every artifact of a deleted session is kept.',
  kept: "You aren't keeping any artifact.",
} as const satisfies Record<StorageArtifactFilter, string>;

const ReportIcon = CONCEPT_ICONS.report;

type Props = {
  readonly scope: StorageScope;
};

export const ArtifactSection = ({ scope }: Props) => {
  const allArtifacts = useAppStore((state) => state.storageArtifacts);
  const { suggestAfterDays, now } = useStorageSummary({ scope });
  const [filter, setFilter] = useState<StorageArtifactFilter>('review');
  const [isConfirming, setIsConfirming] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  const artifacts = useMemo(
    () =>
      allArtifacts.filter((artifact) =>
        storageOwnerMatchesScope({ ownerWorkspace: artifact.workspaceId, scope }),
      ),
    [allArtifacts, scope],
  );

  const byFilter = useMemo(
    () => ({
      review: artifacts.filter((artifact) => storageArtifactFilter({ artifact, now }) === 'review'),
      kept: artifacts.filter((artifact) => storageArtifactFilter({ artifact, now }) === 'kept'),
    }),
    [artifacts, now],
  );
  const suggestedIds = useMemo(
    () =>
      new Set(
        byFilter.review
          .filter((artifact) => isStorageArtifactSuggested({ artifact, now, suggestAfterDays }))
          .map((artifact) => artifact.id),
      ),
    [byFilter.review, now, suggestAfterDays],
  );

  const shownIds = useMemo(
    () => (filter === 'review' ? byFilter.review : byFilter.kept).map((artifact) => artifact.id),
    [byFilter, filter],
  );

  const selection = useListSelection<ArtifactId>({
    orderedIds: shownIds,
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

  const onToggle = useCallback(
    ({ id, isRange = false }: ToggleArtifactParams) => {
      setIsConfirming(false);
      if (isRange) {
        selectRange(id);
        return;
      }
      toggle(id);
    },
    [selectRange, toggle],
  );

  const selectAll = useCallback(() => {
    setIsConfirming(false);
    selectEvery();
  }, [selectEvery]);

  if (artifacts.length === 0) {
    return null;
  }

  const totalBytes = artifacts.reduce((sum, artifact) => sum + (artifact.sizeBytes ?? 0), 0);
  const shown = byFilter[filter];
  const visible = isExpanded || selected.size > 0 ? shown : shown.slice(0, VISIBLE_ROWS);
  const hidden = shown.length - visible.length;
  const suggested = byFilter.review.filter((artifact) => suggestedIds.has(artifact.id));
  const options: ReadonlyArray<SegmentedTabOption<StorageArtifactFilter>> = [
    { value: 'review', label: 'To review', badge: byFilter.review.length },
    { value: 'kept', label: 'Kept', badge: byFilter.kept.length },
  ];

  const onFilter = (next: StorageArtifactFilter) => {
    clearSelection();
    setFilter(next);
  };

  return (
    <section
      ref={sectionRef}
      id="storage-artifacts"
      aria-label="Deleted sessions"
      {...selection.containerProps}
      className="group/select-list relative flex flex-col gap-tight"
    >
      <SectionHeader
        label="Deleted sessions"
        meta={
          <span className="text-meta text-muted-foreground">
            {`${pluralize(artifacts.length, 'item')}, ${formatBytes({ bytes: totalBytes })}`}
          </span>
        }
        icon={<ReportIcon size={ICON_SIZE.row} aria-hidden />}
        action={
          <SegmentedTabs
            ariaLabel="Artifacts from deleted sessions"
            size="sm"
            options={options}
            value={filter}
            onChange={onFilter}
          />
        }
      />
      <Band variant="card">
        {shown.length === 0 ? (
          <p className="px-2 py-2 text-meta text-muted-foreground">{EMPTY_COPY[filter]}</p>
        ) : (
          <div className="@container flex flex-col">
            <ArtifactColumns />
            <div
              className={cn(
                'flex flex-col',
                visible.length >= STRIPED_MIN_ROWS && STRIPED_BLOCK_LIST,
              )}
            >
              {visible.map((artifact) => (
                <ArtifactRow
                  key={artifact.id}
                  artifact={artifact}
                  now={now}
                  suggestAfterDays={suggestAfterDays}
                  isSelecting={selected.size > 0}
                  isSelected={selected.has(artifact.id)}
                  isSuggested={suggestedIds.has(artifact.id)}
                  onToggle={onToggle}
                />
              ))}
            </div>
            {hidden > 0 ? (
              <Button
                variant="ghost"
                size="sm"
                className="self-start"
                onClick={() => setIsExpanded(true)}
              >
                Show {hidden} more
              </Button>
            ) : null}
          </div>
        )}
      </Band>
      {filter === 'review' ? (
        <ArtifactBulkDeleteBar
          artifacts={artifacts}
          suggested={suggested}
          suggestAfterDays={suggestAfterDays}
          selected={selected}
          total={shownIds.length}
          isConfirming={isConfirming}
          onStart={() => {
            selectIds(
              suggested.map((artifact) => artifact.id),
              'replace',
            );
            setIsConfirming(true);
          }}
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

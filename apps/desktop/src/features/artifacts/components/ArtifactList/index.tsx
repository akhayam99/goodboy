import { useMemo, useRef } from 'react';
import {
  Button,
  EmptyLine,
  EmptyState,
  ListGrid,
  PaneShell,
  Notice,
  SelectionMarquee,
} from '@goodboy/ui';
import type { ArtifactId, SessionId } from '@goodboy/types';
import { WireframeImportNotice } from '../../../wireframes/components/WireframeImportNotice';
import { useWireframeImport } from '../../../wireframes/useWireframeImport';
import { useRowFocusKeys } from '../../../../shared/hooks/useRowFocusKeys';
import { useListSelection } from '../../../../shared/hooks/useListSelection';
import { ArtifactBulkBar } from './ArtifactBulkBar';
import { ArtifactSelectionContext, type ArtifactSelectionValue } from './ArtifactSelectionContext';
import { useFileDropTarget } from '../../../../shared/hooks/useFileDropTarget';
import { useAppStore } from '../../../../store';
import { loadStateOf } from '../../../../shared/lib/loadStateOf';
import type { ArtifactFilter } from '../../artifactCollection';
import {
  groupArtifactRows,
  type ArtifactListCounts,
  type ArtifactListRow as Row,
} from '../../artifactListRows';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { GroupBySwitch } from '../../../../shared/components/GroupBySwitch';
import { ListToolbar } from '../../../../shared/components/ListToolbar';
import { ArtifactFilterTabs } from '../ArtifactStudio/ArtifactFilterTabs';
import { ArtifactBranchList } from './ArtifactBranchList';
import type { ArtifactBranchProps, ArtifactOpenParams } from './artifactBranchProps';
import { ArtifactListSkeleton } from './ArtifactListSkeleton';
import { ArtifactStateGroup } from './ArtifactStateGroup';
import { ARTIFACTS_GRID_COLUMNS } from './artifactsGridColumns';
import { ArtifactNewMenu } from './ArtifactNewMenu';
import { useArtifactParts } from './useArtifactParts';
import { useImportReadFailure } from './useImportReadFailure';
import { NAMES } from '../../../../shared/utils/names';

type Props = {
  readonly sessionId: SessionId;
  readonly returnRowId?: string | null;
  readonly rows: ReadonlyArray<Row>;
  readonly counts: ArtifactListCounts;
  readonly filter: ArtifactFilter;
  readonly onFilterChange: (filter: ArtifactFilter) => void;
  readonly onOpen: (params: ArtifactOpenParams) => void;
  readonly branch?: ArtifactBranchProps;
  readonly onImported: (artifactId: ArtifactId) => void;
};

const ARTIFACT_ROW = '[data-list-grid-row]';

const NO_MATCH_LINE: Record<ArtifactFilter, string> = {
  all: 'No artifacts match this filter.',
  plan: 'No plans in this session.',
  report: 'No reports in this session.',
  wireframe: 'No wireframes in this session.',
};

export const ArtifactList = ({
  sessionId,
  returnRowId = null,
  rows,
  counts,
  filter,
  onFilterChange,
  onOpen,
  branch,
  onImported,
}: Props) => {
  const hasLoaded = useAppStore((state) => state.sessionArtifacts[sessionId] !== undefined);
  const error = useAppStore((state) => state.artifactLoadErrors?.[sessionId] ?? null);
  const loadSessionArtifacts = useAppStore((state) => state.loadSessionArtifacts);
  const loadState = loadStateOf({ hasLoaded, isLoading: !hasLoaded, error, count: counts.all });
  const dropRef = useRef<HTMLDivElement>(null);
  useRowFocusKeys({ containerRef: dropRef, rowSelector: ARTIFACT_ROW });
  const importWireframe = useAppStore((state) => state.importWireframe);
  const importer = useWireframeImport({
    commit: async (ready) => {
      const artifact = await importWireframe({
        sessionId,
        title: ready.title,
        sourceText: ready.sourceText,
        fidelity: ready.fidelity,
      });
      onImported(artifact.id);
    },
  });
  const importRead = useImportReadFailure({ importer, sessionId });
  const { isDragging } = useFileDropTarget({
    targetRef: dropRef,
    onDropPaths: ({ paths }) => {
      const json = paths.find((path) => path.toLowerCase().endsWith('.json')) ?? null;
      if (json !== null) {
        importRead.readPath({ path: json });
      }
    },
  });
  const { openPartsIds, toggleParts } = useArtifactParts();
  const groups = useMemo(() => groupArtifactRows({ rows }), [rows]);
  const isEmptyShown = loadState === 'empty';
  const listRef = useRef<HTMLDivElement>(null);
  const storedRows = useMemo(
    () => rows.filter((row) => row.target.kind === 'artifact' && row.group !== 'deleted'),
    [rows],
  );
  const selectableIds = useMemo(() => storedRows.map((row) => row.id), [storedRows]);
  const selection = useListSelection<string>({
    orderedIds: selectableIds,
    containerRef: listRef,
    rowSelector: ARTIFACT_ROW,
  });
  const { toggle, selectRange } = selection;
  const selecting = useMemo<ArtifactSelectionValue>(
    () => ({
      isChecked: selection.isSelected,
      onRowClick: selection.onRowClick,
      onToggle: ({ id, isRange }) => (isRange ? selectRange(id) : toggle(id)),
    }),
    [selection.isSelected, selection.onRowClick, selectRange, toggle],
  );
  const selectedArtifactIds = storedRows.flatMap((row) =>
    row.target.kind === 'artifact' && selection.isSelected(row.id) ? [row.target.artifactId] : [],
  );

  return (
    <PaneShell page="artifacts">
      <div
        ref={dropRef}
        data-drop-composer
        data-testid="artifact-lens-drop"
        data-dragging={isDragging}
        className="flex min-w-0 flex-col gap-default"
      >
        {isEmptyShown ? null : (
          <ListToolbar
            filters={
              counts.all === 0 ? null : (
                <>
                  <ArtifactFilterTabs value={filter} counts={counts} onChange={onFilterChange} />
                  {branch === undefined || branch.branchCount < 2 ? null : (
                    <GroupBySwitch
                      value={branch.groupBy}
                      onChange={(next) => branch.onGroupByChange({ groupBy: next })}
                    />
                  )}
                </>
              )
            }
            action={
              <ArtifactNewMenu
                sessionId={sessionId}
                isEmpty={counts.all === 0}
                onImportWireframe={importRead.pick}
              />
            }
          />
        )}
        {importer.pending === null ? null : (
          <WireframeImportNotice
            pending={importer.pending}
            isBusy={importer.isBusy}
            error={importer.error}
            onConfirm={importer.confirm}
            onCancel={importer.cancel}
          />
        )}
        {loadState === 'loading' ? (
          <ArtifactListSkeleton />
        ) : loadState === 'error' ? (
          <Notice
            tone="danger"
            placement="inline"
            role="alert"
            title="Couldn't load artifacts"
            detail={error}
            actions={
              <Button size="sm" onClick={() => void loadSessionArtifacts(sessionId)}>
                Retry
              </Button>
            }
          />
        ) : rows.length === 0 && counts.all === 0 ? (
          <EmptyState
            size="page"
            icon={CONCEPT_ICONS.artifacts}
            title="No artifacts yet"
            description="Plans, reports and wireframes this session wrote."
            action={
              <ArtifactNewMenu sessionId={sessionId} isEmpty onImportWireframe={importRead.pick} />
            }
          />
        ) : rows.length === 0 ? (
          <EmptyLine
            className="[&>p]:flex-none"
            action={
              filter === 'all' ? undefined : (
                <Button variant="ghost" size="xs" onClick={() => onFilterChange('all')}>
                  {NAMES.clearFilter}
                </Button>
              )
            }
          >
            {NO_MATCH_LINE[filter]}
          </EmptyLine>
        ) : (
          <ArtifactSelectionContext.Provider value={selecting}>
            <div
              ref={listRef}
              data-testid="artifact-list"
              {...selection.containerProps}
              className="group/select-list relative min-w-0"
            >
              <ListGrid
                label="Artifacts"
                columns={ARTIFACTS_GRID_COLUMNS}
                isGrouped
                isSelectable={selectableIds.length > 0}
              >
                {branch !== undefined && branch.groupBy === 'branch' ? (
                  <ArtifactBranchList
                    view={branch.view}
                    returnRowId={returnRowId}
                    mounts={branch.mounts}
                    sessionId={sessionId}
                    openPartsIds={openPartsIds}
                    onTogglePartsOf={toggleParts}
                    onOpenRow={onOpen}
                    onOpenBranch={branch.onOpenBranch}
                    canOpenBranch={branch.canOpenBranch}
                  />
                ) : (
                  groups.map((entry) => (
                    <ArtifactStateGroup
                      key={entry.group}
                      group={entry.group}
                      rows={entry.rows}
                      sessionId={sessionId}
                      openPartsIds={openPartsIds}
                      onTogglePartsOf={toggleParts}
                      onOpenRow={onOpen}
                    />
                  ))
                )}
              </ListGrid>
              <SelectionMarquee rect={selection.lassoRect} />
              <ArtifactBulkBar
                sessionId={sessionId}
                artifactIds={selectedArtifactIds}
                total={selectableIds.length}
                onClear={selection.clear}
                onSelectAll={selection.selectAll}
              />
            </div>
          </ArtifactSelectionContext.Provider>
        )}
      </div>
    </PaneShell>
  );
};

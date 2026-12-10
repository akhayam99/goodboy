import { useMemo, useRef } from 'react';
import { Button, ListGrid, ListGridGroup, PaneShell, SelectionMarquee } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { NAMES } from '../../../../../../shared/utils/names';
import { useNow } from '../../../../../../shared/hooks/useNow';
import { useListSelection } from '../../../../../../shared/hooks/useListSelection';
import { useSessionRuns } from '../../../../hooks/useSessionRuns';
import { openStartRun } from '../../../../startRun/openStartRun';
import { runGroupsOf } from '../../../../runGroupsOf';
import type { SessionRun } from '../../../../sessionRunsOf';
import { openSessionRun } from '../../../RunRow/openSessionRun';
import { useRunVerbPress } from '../../../RunRow/useRunVerbPress';
import { RunsBulkBar } from './RunsBulkBar';
import { RunsListRow } from './RunsListRow';
import { RUNS_LIST_COLUMNS } from './runsListColumns';

type Props = {
  readonly session: Session;
};

type RowParams = {
  readonly run: SessionRun;
};

const RUN_ROW = '[data-list-grid-row]';

export const RunsList = ({ session }: Props) => {
  const sessionId = session.id;
  const now = useNow(30_000);
  const runs = useSessionRuns({ session });
  const verbPress = useRunVerbPress({ sessionId });
  const groups = useMemo(
    () => runGroupsOf({ runs: runs.filter((run) => !run.isArchived) }),
    [runs],
  );
  const listRef = useRef<HTMLDivElement>(null);
  const orderedIds = useMemo(
    () => groups.flatMap((group) => group.runs.map((run) => run.id)),
    [groups],
  );
  const selection = useListSelection<string>({
    orderedIds,
    containerRef: listRef,
    rowSelector: RUN_ROW,
  });
  const { toggle, selectRange, onRowClick } = selection;
  const selectedRuns = groups.flatMap((group) =>
    group.runs.filter((run) => selection.isSelected(run.id)),
  );
  const renderRow = ({ run }: RowParams) => (
    <RunsListRow
      key={run.id}
      session={session}
      run={run}
      now={now}
      isVerbBusy={verbPress.isBusy({ run })}
      selection={{
        isChecked: selection.isSelected(run.id),
        isSelecting: selection.hasSelection,
        onToggle: ({ isRange }) => (isRange ? selectRange(run.id) : toggle(run.id)),
        onRowClick: ({ event }) => onRowClick({ id: run.id, event }),
      }}
      onOpen={() => openSessionRun({ sessionId, run })}
      onVerb={() => verbPress.press({ run })}
    />
  );
  return (
    <PaneShell page="runs">
      <div className="flex min-w-0 flex-col gap-default">
        <div data-runs-actions="" className="flex items-center justify-end">
          <Button variant="ghost" size="xs" onClick={() => openStartRun({ sessionId })}>
            Start a run
          </Button>
        </div>
        <div
          ref={listRef}
          {...selection.containerProps}
          className="group/select-list relative min-w-0"
        >
          <ListGrid label={NAMES.runs} columns={RUNS_LIST_COLUMNS} isGrouped isSelectable>
            {groups.map((group) => (
              <ListGridGroup
                key={group.key}
                headingLevel={2}
                label={group.label}
                count={group.runs.length}
              >
                {group.runs.map((run) => renderRow({ run }))}
              </ListGridGroup>
            ))}
          </ListGrid>
          <SelectionMarquee rect={selection.lassoRect} />
          <RunsBulkBar
            sessionId={sessionId}
            runs={selectedRuns}
            total={orderedIds.length}
            onClear={selection.clear}
            onSelectAll={selection.selectAll}
          />
        </div>
      </div>
    </PaneShell>
  );
};

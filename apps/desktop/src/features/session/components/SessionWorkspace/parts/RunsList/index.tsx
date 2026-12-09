import { useMemo } from 'react';
import { Button, ListGrid, ListGridGroup, PaneShell } from '@goodboy/ui';
import type { Session } from '@goodboy/types';
import { NAMES } from '../../../../../../shared/utils/names';
import { useNow } from '../../../../../../shared/hooks/useNow';
import { useSessionRuns } from '../../../../hooks/useSessionRuns';
import { openStartRun } from '../../../../startRun/openStartRun';
import { runGroupsOf } from '../../../../runGroupsOf';
import type { SessionRun } from '../../../../sessionRunsOf';
import { openSessionRun } from '../../../RunRow/openSessionRun';
import { useRunVerbPress } from '../../../RunRow/useRunVerbPress';
import { RunsListRow } from './RunsListRow';
import { RUNS_LIST_COLUMNS } from './runsListColumns';

type Props = {
  readonly session: Session;
};

type RowParams = {
  readonly run: SessionRun;
};

export const RunsList = ({ session }: Props) => {
  const sessionId = session.id;
  const now = useNow(30_000);
  const runs = useSessionRuns({ session });
  const verbPress = useRunVerbPress({ sessionId });
  const groups = useMemo(
    () => runGroupsOf({ runs: runs.filter((run) => !run.isArchived) }),
    [runs],
  );
  const renderRow = ({ run }: RowParams) => (
    <RunsListRow
      key={run.id}
      session={session}
      run={run}
      now={now}
      isVerbBusy={verbPress.isBusy({ run })}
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
        <ListGrid label={NAMES.runs} columns={RUNS_LIST_COLUMNS} isGrouped>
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
      </div>
    </PaneShell>
  );
};

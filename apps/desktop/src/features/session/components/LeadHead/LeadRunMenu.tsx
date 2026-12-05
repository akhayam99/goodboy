import { useMemo } from 'react';
import { SelectableRow, StateDot, TruncatedText } from '@goodboy/ui';
import type { AgentId, Session } from '@goodboy/types';
import { NAMES } from '../../../../shared/utils/names';
import type { SessionRun } from '../../sessionRunsOf';
import { openSessionRun } from '../RunRow/openSessionRun';

type Props = {
  readonly session: Session;
  readonly runs: ReadonlyArray<SessionRun>;
  readonly agentId: AgentId;
  readonly onClose: () => void;
};

type OpenRunParams = {
  readonly run: SessionRun;
  readonly agentId: AgentId;
};

const isOpenRun = ({ run, agentId }: OpenRunParams) =>
  run.open.kind !== 'run' && run.open.agentId === agentId;

export const LeadRunMenu = ({ session, runs, agentId, onClose }: Props) => {
  const newestFirst = useMemo(
    () => runs.filter((run) => !run.isArchived).sort((a, b) => b.startedAt - a.startedAt),
    [runs],
  );
  return (
    <div role="group" aria-label="Runs" className="flex flex-col gap-0.5 p-1">
      {newestFirst.map((run) => (
        <SelectableRow
          key={run.id}
          selected={isOpenRun({ run, agentId })}
          ariaCurrent={isOpenRun({ run, agentId }) ? 'true' : undefined}
          onClick={() => {
            openSessionRun({ sessionId: session.id, run });
            onClose();
          }}
        >
          <span className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1">
            <StateDot state={run.dot} label={run.stateWord} isLive={run.dot === 'running'} />
            <TruncatedText className="min-w-0 flex-1 truncate">{run.title}</TruncatedText>
            {run.isOlderRun ? (
              <span className="shrink-0 text-meta text-faint-foreground">
                {NAMES.runKind.olderRun}
              </span>
            ) : null}
            <span className="shrink-0 text-meta text-muted-foreground">{run.stateWord}</span>
          </span>
        </SelectableRow>
      ))}
    </div>
  );
};

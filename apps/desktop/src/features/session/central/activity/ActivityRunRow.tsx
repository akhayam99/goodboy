import { brandId, type AgentId, type SessionId } from '@goodboy/types';
import { formatClock } from '../../../../shared/utils/time/formatClock';
import { AgentRing } from '../../components/SessionOverviewPane/AgentRing';
import { WorkEntryRow } from '../../components/WorkEntryRow';
import type { RunFoldsApi } from '../../components/LeadPage/RunGraph/useRunFolds';
import { useTimelineOpen } from '../../hooks/useTimelineOpen';
import type { SpineRun } from '../../timeline/sessionSpineTypes';
import { ActivityLines } from './ActivityLines';
import { ActivityRunMenu } from './ActivityRunMenu';
import { ActivityVerb } from './ActivityVerb';

type FocusParams = {
  readonly agentId: string;
  readonly label: string;
};

type Props = {
  readonly sessionId: SessionId;
  readonly run: SpineRun;
  readonly isLast: boolean;
  readonly folds: RunFoldsApi;
  readonly onFocusAgent: (params: FocusParams) => void;
};

export const ActivityRunRow = ({ sessionId, run, isLast, folds, onFocusAgent }: Props) => {
  const targetOf = useTimelineOpen({ sessionId });
  const target = targetOf({ entry: run.entry });
  const isOpen = folds.isOpenOf({ key: run.id });
  const made = run.events.find((event) => event.result !== null)?.text ?? null;
  const line = run.question ?? [run.stateWord, made].filter((part) => part !== null).join('. ');
  return (
    <ActivityRunMenu sessionId={sessionId} agentId={run.agentId} runId={run.id}>
      {(menu) => (
        <WorkEntryRow
          id={run.id}
          label={`${run.meta.join(', ')}, ${run.stateWord}. ${run.title}`}
          mark={
            <AgentRing
              sessionId={sessionId}
              agentId={brandId<AgentId>({ value: run.agentId })}
              state={run.state}
            />
          }
          title={run.title}
          note={null}
          line={line}
          full={<p className="text-body text-muted-foreground">{line}</p>}
          time={formatClock({ at: run.atMs })}
          results={null}
          tail={null}
          isOpen={isOpen}
          isLast={isLast}
          isUnread={run.isUnread}
          {...(menu !== null && { menu })}
          onToggle={() => folds.setFold({ key: run.id, isOpen: !isOpen })}
        >
          {run.events.length === 0 ? null : (
            <ActivityLines sessionId={sessionId} events={run.events} onFocusAgent={onFocusAgent} />
          )}
          {target === null ? null : (
            <div className="flex">
              <ActivityVerb isFlush label={target.label} onClick={target.open} />
            </div>
          )}
        </WorkEntryRow>
      )}
    </ActivityRunMenu>
  );
};

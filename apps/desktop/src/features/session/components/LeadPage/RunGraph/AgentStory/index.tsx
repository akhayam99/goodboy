import type { AutoArtifactLedgerRow } from '@goodboy/db';
import { Button } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { agentPlace } from '../../../../../../store/slices/navigation/place';
import { NAMES } from '../../../../../../shared/utils/names';
import { spendTextOf } from '../../../../../../shared/utils/spendTextOf';
import { actionIntentOf } from '../../../../../actions/actionIntentOf';
import { mountChangesPlaceOf } from '../../../../../branch/mountChangesPlaceOf';
import type { AgentEvent } from '../../../../../auto/graph/agentEventTypes';
import type { RunGraph, RunGraphRow } from '../../../../../auto/graph/runGraphTypes';
import { DelegationClock } from '../../../../../auto/chat/DelegationClock';
import { openArtifactPage } from '../../../../../artifacts/openArtifactPage';
import { PROVIDER_LABEL } from '../../../../../providers/providerLabel';
import { RunGraphProviderMark } from '../RunGraphProviderMark';
import { rowModelOf } from '../rowModelOf';
import { StoryDid } from './StoryDid';
import { StoryLine } from './StoryLine';
import { StoryMade } from './StoryMade';
import { StoryTries } from './StoryTries';
import { startedByTextOf } from './startedByTextOf';
import { storyVerdictOf } from './storyVerdictOf';

type ShowParams = {
  readonly rowKey: string;
};

type Props = {
  readonly sessionId: SessionId;
  readonly row: RunGraphRow;
  readonly graph: RunGraph;
  readonly events: ReadonlyArray<AgentEvent>;
  readonly artifacts: ReadonlyArray<AutoArtifactLedgerRow>;
  readonly onShowRow: (params: ShowParams) => void;
};

type ReportParams = {
  readonly row: RunGraphRow;
  readonly artifacts: ReadonlyArray<AutoArtifactLedgerRow>;
};

const reportIdOf = ({ row, artifacts }: ReportParams) => {
  const owned = new Set(row.story.tries.map((attempt) => attempt.delegationId));
  return (
    artifacts.find(
      (entry) => entry.artifact.kind === 'report' && owned.has(entry.artifact.ownerDelegationId),
    )?.artifact.artifactId ?? null
  );
};

export const AgentStory = ({ sessionId, row, graph, events, artifacts, onShowRow }: Props) => {
  const navigate = useAppStore((state) => state.navigate);
  const verdict = storyVerdictOf({ row });
  const { story } = row;
  const sentence = row.kind === 'refusal' ? (row.refusal?.reason ?? null) : story.firstLine;
  const startedBy = startedByTextOf({ row, graph });
  const model = rowModelOf({ provider: story.provider, model: story.model });
  const spend = story.spendUsd === null ? null : spendTextOf({ spentUsd: story.spendUsd });
  const did = events.filter((event) => event.subjectKey === row.key);
  const reportId = reportIdOf({ row, artifacts });
  const agentId = row.agentId;
  const mountId = useAppStore(
    (state) =>
      (state.sessionPhaseRuns[sessionId] ?? []).find((agent) => agent.id === agentId)?.mountId ??
      null,
  );
  const { made } = story;
  const isMadeEmpty =
    made.changedFileCount === 0 &&
    !made.isPushed &&
    made.pullRequest === null &&
    made.reportCount === 0 &&
    made.questionCount === 0;
  return (
    <div
      data-agent-story={row.key}
      className="flex flex-col gap-default border-l-2 border-border-soft py-tight pl-default"
    >
      {verdict === null && sentence === null ? null : (
        <p className="text-ui text-foreground">
          {verdict === null ? null : (
            <span className={verdict.className}>{`${verdict.word}. `}</span>
          )}
          {sentence !== null && sentence !== row.stateWord ? sentence : null}
        </p>
      )}
      {row.notes.map((note) => (
        <p key={`${note.kind}:${note.atMs}`} className="text-meta text-muted-foreground">
          {`It was refused before it started: ${note.reason}`}
        </p>
      ))}
      {row.kind === 'agent' && !isMadeEmpty ? (
        <StoryLine label="Made">
          <StoryMade sessionId={sessionId} made={story.made} />
        </StoryLine>
      ) : null}
      {startedBy === null ? null : (
        <StoryLine label={row.kind === 'refusal' ? 'Asked by' : 'Started by'}>
          <span>{startedBy.text}</span>
          {startedBy.targetKey === null || startedBy.targetLabel === null ? null : (
            <>
              {'. '}
              <Button
                variant="quiet"
                size="xs"
                intent={actionIntentOf({ verb: 'show' })}
                onClick={() => onShowRow({ rowKey: startedBy.targetKey ?? row.key })}
              >
                {startedBy.targetLabel}
              </Button>
            </>
          )}
        </StoryLine>
      )}
      {model.providerId === null && model.label === null ? null : (
        <StoryLine label="Model">
          <span className="inline-flex items-center gap-1">
            <RunGraphProviderMark provider={model.providerId} />
            {[
              model.label,
              model.providerId === null ? null : PROVIDER_LABEL[model.providerId],
              story.effort === null ? null : `${story.effort} effort`,
            ]
              .filter((part) => part !== null)
              .join(' · ')}
          </span>
        </StoryLine>
      )}
      {spend === null || row.kind === 'refusal' ? null : (
        <StoryLine label="Cost">
          <span className="inline-flex items-center gap-tight">
            <span className="tabular-nums">{spend}</span>
            {agentId === null ? null : (
              <DelegationClock agentId={agentId} isLive={row.stateKey === 'running'} />
            )}
          </span>
        </StoryLine>
      )}
      {story.tries.length > 1 ? (
        <StoryLine label="Tries">
          <StoryTries tries={story.tries} />
        </StoryLine>
      ) : null}
      {did.length === 0 ? null : (
        <StoryLine label="Did">
          <StoryDid events={did} ownRowKey={row.kind === 'agent' ? row.key : null} />
        </StoryLine>
      )}
      {agentId === null && reportId === null && story.made.changedFileCount === 0 ? null : (
        <div className="flex items-center gap-default">
          {agentId === null ? null : (
            <Button
              variant="secondary"
              size="xs"
              intent={actionIntentOf({ verb: 'open' })}
              onClick={() => navigate({ to: agentPlace({ sessionId, agentId }) })}
            >
              {NAMES.openAgent}
            </Button>
          )}
          {story.made.changedFileCount === 0 ? null : (
            <Button
              variant="quiet"
              size="xs"
              intent={actionIntentOf({ verb: 'open' })}
              onClick={() =>
                navigate({
                  to: mountChangesPlaceOf({ state: useAppStore.getState(), sessionId, mountId }),
                })
              }
            >
              {NAMES.openInChanges}
            </Button>
          )}
          {reportId === null ? null : (
            <Button
              variant="quiet"
              size="xs"
              intent={actionIntentOf({ verb: 'open' })}
              onClick={() => openArtifactPage({ sessionId, artifactId: reportId })}
            >
              Open report
            </Button>
          )}
        </div>
      )}
    </div>
  );
};

import type { AutoArtifactLedgerRow } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import type { SpineRowData } from '@goodboy/ui/run-spine';
import { AgentRowHead } from '../../../../auto/chat/AgentRowHead';
import { DelegationClock } from '../../../../auto/chat/DelegationClock';
import { shortPathsOf } from '../../../../auto/chat/shortPathsOf';
import type { AgentEvent } from '../../../../auto/graph/agentEventTypes';
import type { RunGraph, RunGraphRow } from '../../../../auto/graph/runGraphTypes';
import { AgentStory } from './AgentStory';
import { RunRowFacts } from './RunRowFacts';
import { RunRowMark } from './RunRowMark';
import { RunRowSentence } from './RunRowSentence';
import { RunRowNews } from './RunRowNews';
import { rowSentenceOf } from './rowSentenceOf';
import { rowWordOf } from './rowWordOf';
import { RunGraphAnswer } from './RunGraphAnswer';
import { RunGraphProviderMark } from './RunGraphProviderMark';
import { laneParentKeyOf } from './laneParentKeyOf';
import { rowModelOf } from './rowModelOf';
import { spineStateOf } from './spineStateOf';

type ShowParams = {
  readonly rowKey: string;
};

type Params = {
  readonly sessionId: SessionId;
  readonly row: RunGraphRow;
  readonly graph: RunGraph;
  readonly events: ReadonlyArray<AgentEvent>;
  readonly artifacts: ReadonlyArray<AutoArtifactLedgerRow>;
  readonly onShowRow: (params: ShowParams) => void;
};

export const agentRowOf = ({
  sessionId,
  row,
  graph,
  events,
  artifacts,
  onShowRow,
}: Params): SpineRowData => {
  const model = rowModelOf({ provider: row.story.provider, model: row.story.model });
  const agentId = row.agentId;
  const parentId = laneParentKeyOf({ row, graph });
  const word = rowWordOf({ row });
  const isWaiting = row.stateKey === 'queued';
  return {
    id: row.key,
    lane: parentId === null ? 0 : 1,
    parentId,
    state: spineStateOf({ key: row.stateKey }),
    isSettled: row.isSettled,
    number: row.number,
    stateWord: word.text,
    title: row.title,
    mark: <RunRowMark row={row} />,
    head: (
      <AgentRowHead
        name={row.noun}
        number={row.number}
        task={row.title === row.noun ? '' : shortPathsOf({ text: row.title })}
        isWaiting={isWaiting}
        isTaskFocusable={false}
        model={
          row.kind === 'refusal' || isWaiting ? null : (
            <span className="inline-flex shrink-0 items-center gap-1 text-meta text-faint-foreground @max-[480px]/agents:hidden">
              <RunGraphProviderMark provider={model.providerId} />
              {model.label}
            </span>
          )
        }
        time={
          agentId === null || isWaiting ? null : (
            <DelegationClock agentId={agentId} isLive={row.stateKey === 'running'} />
          )
        }
      />
    ),
    news: (
      <RunRowNews facts={<RunRowFacts made={row.story.made} />}>
        <RunRowSentence
          word={word}
          sentence={rowSentenceOf({ row })}
          isDone={row.stateKey === 'done' && word.text === row.stateWord}
        />
      </RunRowNews>
    ),
    action:
      agentId !== null && row.stateKey === 'needs_you' ? (
        <RunGraphAnswer sessionId={sessionId} agentId={agentId} />
      ) : null,
    story: (
      <AgentStory
        sessionId={sessionId}
        row={row}
        graph={graph}
        events={events}
        artifacts={artifacts}
        onShowRow={onShowRow}
      />
    ),
  };
};

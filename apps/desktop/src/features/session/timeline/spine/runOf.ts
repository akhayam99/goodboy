import type { TimelineAgentEntry } from '../buildTimelineGroups';
import type { AgentFinish, SpineEvent, SpineRun, SpineRunKind } from '../sessionSpineTypes';
import type { SpineRunState } from './spineStateOfRow';

type Params = {
  readonly runId: string;
  readonly runKind: SpineRunKind;
  readonly entry: TimelineAgentEntry;
  readonly runState: SpineRunState;
  readonly question: string | null;
  readonly title: string;
  readonly meta: ReadonlyArray<string>;
  readonly events: ReadonlyArray<SpineEvent>;
  readonly agentIds: ReadonlyArray<string>;
  readonly finishes: ReadonlyArray<AgentFinish>;
  readonly mountIds: ReadonlyArray<string>;
  readonly isUnread: boolean;
};

type ParsedOfParams = {
  readonly at: string | null | undefined;
};

const parsedOf = ({ at }: ParsedOfParams): number | null =>
  at === null || at === undefined ? null : Date.parse(at);

export const runOf = ({
  runId,
  runKind,
  entry,
  runState,
  question,
  title,
  meta,
  events,
  agentIds,
  finishes,
  mountIds,
  isUnread,
}: Params): SpineRun => {
  const ordered = [...events].sort((first, second) =>
    second.atMs === first.atMs ? first.id.localeCompare(second.id) : second.atMs - first.atMs,
  );
  const fallbackAt =
    parsedOf({ at: entry.at }) ?? parsedOf({ at: entry.agent.lastFinishedAt }) ?? 0;
  return {
    kind: 'run',
    id: runId,
    runKind,
    entry,
    agentId: entry.agent.id,
    state: runState.state,
    stateWord: runState.word,
    question,
    title,
    atMs: ordered[0]?.atMs ?? fallbackAt,
    meta,
    isUnread,
    events: ordered,
    agentIds,
    finishes,
    mountIds,
    text: [title, runState.word, question ?? '', ...meta].join(' '),
  };
};

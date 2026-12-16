import type { TimelineAgentEntry } from '../buildTimelineGroups';
import type { SpineEvent, SpineRun, SpineRunKind } from '../sessionSpineTypes';
import type { SpineRunState } from './spineStateOfRow';

type Params = {
  readonly runId: string;
  readonly runKind: SpineRunKind;
  readonly entry: TimelineAgentEntry;
  readonly runState: SpineRunState;
  readonly title: string;
  readonly meta: ReadonlyArray<string>;
  readonly events: ReadonlyArray<SpineEvent>;
  readonly agentIds: ReadonlyArray<string>;
  readonly mountIds: ReadonlyArray<string>;
  readonly isUnread: boolean;
};

const OPEN_STATES = new Set<string>(['running', 'needsYou', 'needsApproval']);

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
  title,
  meta,
  events,
  agentIds,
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
    title,
    atMs: ordered[0]?.atMs ?? fallbackAt,
    startedAtMs: parsedOf({ at: entry.agent.startedAt }) ?? parsedOf({ at: entry.at }),
    meta,
    isOpenByDefault: OPEN_STATES.has(runState.state),
    isUnread,
    events: ordered,
    agentIds,
    mountIds,
    text: [title, runState.word, ...meta].join(' '),
  };
};

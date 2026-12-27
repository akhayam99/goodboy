import { unionDurationMs, type TimeInterval } from '@goodboy/core/estimates';
import type { Agent, IsoDateTime, MeasuredTurnSpan } from '@goodboy/types';

export type TimedAgent = Pick<
  Agent,
  'id' | 'status' | 'startedAt' | 'completedAt' | 'stoppedAt' | 'lastFinishedAt'
>;

type Params = {
  readonly agent: TimedAgent;
  readonly spans: ReadonlyArray<MeasuredTurnSpan>;
  readonly liveSince: IsoDateTime | null;
  readonly now: number;
};

type StoredParams = {
  readonly agent: TimedAgent;
  readonly now: number;
};

const storedIntervalOf = ({ agent, now }: StoredParams): TimeInterval | null => {
  if (agent.startedAt === undefined) {
    return null;
  }
  const startMs = Date.parse(agent.startedAt);
  if (agent.status === 'running') {
    return { startMs, endMs: now };
  }
  const endedAt = agent.stoppedAt ?? agent.completedAt ?? agent.lastFinishedAt;
  return endedAt === undefined ? null : { startMs, endMs: Date.parse(endedAt) };
};

export const agentElapsedMsOf = ({ agent, spans, liveSince, now }: Params): number => {
  const measured = spans
    .filter((span) => span.agentId === agent.id)
    .map((span): TimeInterval => ({ startMs: span.startedAtMs, endMs: span.endedAtMs }));
  const live = liveSince === null ? [] : [{ startMs: Date.parse(liveSince), endMs: now }];
  const intervals = [...measured, ...live];
  const stored = intervals.length > 0 ? null : storedIntervalOf({ agent, now });
  return unionDurationMs({ intervals: stored === null ? intervals : [stored] });
};

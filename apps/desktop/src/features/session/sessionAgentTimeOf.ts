import type { Agent, IsoDateTime, MeasuredTurnSpan } from '@goodboy/types';
import { agentElapsedMsOf, type TimedAgent } from './agentElapsedMsOf';

type Params = {
  readonly agents: ReadonlyArray<TimedAgent & Pick<Agent, 'deletedAt'>>;
  readonly spans: ReadonlyArray<MeasuredTurnSpan>;
  readonly liveSince: Readonly<Record<string, IsoDateTime>>;
  readonly now: number;
};

export const sessionAgentTimeOf = ({ agents, spans, liveSince, now }: Params): number =>
  agents
    .filter((agent) => agent.deletedAt === undefined)
    .reduce(
      (sum, agent) =>
        sum + agentElapsedMsOf({ agent, spans, liveSince: liveSince[agent.id] ?? null, now }),
      0,
    );

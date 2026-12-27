import type { Agent } from '@goodboy/types';
import { pullRequestStateWordOf } from '../../branch/pullRequestStateWordOf';
import type { TraceRow } from './traceOf';

type Params = {
  readonly sessionId: string;
  readonly trace: ReadonlyArray<TraceRow>;
  readonly agents: ReadonlyArray<Agent> | undefined;
};

type Thing = Readonly<{
  atMs: number;
  text: string;
}>;

type TraceParams = {
  readonly row: TraceRow;
  readonly sessionId: string;
};

type AgentParams = {
  readonly agent: Agent;
};

const tracedOf = ({ row, sessionId }: TraceParams): ReadonlyArray<Thing> => {
  if (row.kind === 'meeting' || row.sessionId !== sessionId) {
    return [];
  }
  if (row.kind === 'stopped') {
    return [{ atMs: row.atMs, text: 'An agent stopped' }];
  }
  if (row.kind === 'report') {
    return [{ atMs: row.atMs, text: `Report ${row.title}` }];
  }
  const word = row.step === 'opened' ? 'Opened' : pullRequestStateWordOf({ state: row.step });
  return [{ atMs: row.atMs, text: `${word ?? 'Opened'} ${row.number} ${row.title}` }];
};

const finishedOf = ({ agent }: AgentParams): ReadonlyArray<Thing> =>
  agent.lastFinishedAt == null
    ? []
    : [
        {
          atMs: Date.parse(agent.lastFinishedAt),
          text: `${agent.name} ${agent.status === 'failed' ? 'failed' : 'finished'}`,
        },
      ];

export const lastThingOf = ({ sessionId, trace, agents = [] }: Params): string | null => {
  const things = [
    ...trace.flatMap((row) => tracedOf({ row, sessionId })),
    ...agents.flatMap((agent) => finishedOf({ agent })),
  ];
  const [last] = things.sort((left, right) => right.atMs - left.atMs);
  return last?.text ?? null;
};

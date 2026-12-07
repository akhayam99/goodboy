import type { AgentStatus } from '@goodboy/types';

export type RunKindPhase = 'live' | 'ended' | 'finished';

type Params = {
  readonly status: AgentStatus | null;
};

const ENDED_STATUSES: ReadonlyArray<AgentStatus> = ['failed', 'blocked', 'stopped'];

const LIVE_STATUSES: ReadonlyArray<AgentStatus> = ['running', 'pending'];

export const runKindPhaseOf = ({ status }: Params): RunKindPhase => {
  if (status === null) {
    return 'finished';
  }
  if (LIVE_STATUSES.includes(status)) {
    return 'live';
  }
  return ENDED_STATUSES.includes(status) ? 'ended' : 'finished';
};

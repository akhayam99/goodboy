import type { DelegationCardModel } from './delegationCardOf';

export type AgentRowState = 'running' | 'queued' | 'needsYou' | 'done' | 'failed' | 'stopped';

type Params = {
  readonly card: DelegationCardModel;
};

export const agentRowStateOf = ({ card }: Params): AgentRowState => {
  switch (card.status.state) {
    case 'stopping':
    case 'starting':
    case 'running':
      return 'running';
    case 'queued':
      return 'queued';
    case 'confirming':
    case 'paused':
    case 'blocked':
    case 'returned':
    case 'timedOut':
      return 'needsYou';
    case 'done':
      return 'done';
    case 'failed':
      return 'failed';
    case 'stopped':
      return 'stopped';
    default: {
      const exhaustive: never = card.status.state;
      return exhaustive;
    }
  }
};

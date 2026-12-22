import type { RingTone } from '@goodboy/ui';
import type { AgentRowState } from './agentRowStateOf';

export type AgentRing = Readonly<{
  fraction: number | null;
  isIndeterminate: boolean;
  tone: RingTone;
}>;

type Params = {
  readonly state: AgentRowState;
  readonly fraction: number | null;
};

export const agentRingOf = ({ state, fraction }: Params): AgentRing | null => {
  switch (state) {
    case 'running':
      return { fraction, isIndeterminate: fraction === null, tone: 'neutral' };
    case 'needsYou':
      return { fraction: 1, isIndeterminate: false, tone: 'warning' };
    case 'failed':
      return { fraction: 1, isIndeterminate: false, tone: 'danger' };
    case 'queued':
    case 'done':
    case 'stopped':
    case 'retried':
    case 'leadHandling':
      return null;
    default: {
      const exhaustive: never = state;
      return exhaustive;
    }
  }
};

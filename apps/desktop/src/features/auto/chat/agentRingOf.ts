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
      return { fraction, isIndeterminate: fraction === null, tone: 'info' };
    case 'needsYou':
      return { fraction: 1, isIndeterminate: false, tone: 'warning' };
    case 'failed':
    case 'leadHandling':
      return { fraction: 1, isIndeterminate: false, tone: 'danger' };
    case 'done':
      return { fraction: 1, isIndeterminate: false, tone: 'success' };
    case 'stopped':
    case 'retried':
      return { fraction: 1, isIndeterminate: false, tone: 'neutral' };
    case 'queued':
      return null;
    default: {
      const exhaustive: never = state;
      return exhaustive;
    }
  }
};

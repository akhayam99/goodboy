import { StateDot, type DotState } from '@goodboy/ui';
import type { AgentRowState } from '../agentRowStateOf';

type Props = {
  readonly state: AgentRowState;
  readonly label: string;
};

const DOT_OF: Readonly<Record<AgentRowState, DotState>> = {
  running: 'running',
  queued: 'idle',
  needsYou: 'needsYou',
  done: 'done',
  failed: 'failed',
  stopped: 'stopped',
};

export const TraceNodeMark = ({ state, label }: Props) => (
  <StateDot state={DOT_OF[state]} label={label} isLive={state === 'running'} />
);

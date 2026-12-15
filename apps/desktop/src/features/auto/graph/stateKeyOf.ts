import type { AutoDelegation } from '@goodboy/db';
import type { AgentState } from '../../workTreeModel/agentStateOf';
import type { RunGraphStateKey } from './runGraphTypes';

type Params = {
  readonly state: AgentState;
  readonly delegation: AutoDelegation | null;
};

type WaitingParams = {
  readonly state: AgentState;
};

const waitingKeyOf = ({ state }: WaitingParams): RunGraphStateKey => {
  const kind = state.row.reason?.kind;
  if (kind === 'needsApproval') {
    return 'needs_approval';
  }
  if (kind === 'blocked' || kind === 'noArtifact') {
    return 'blocked';
  }
  if (kind === 'agentStopped' || kind === 'stopped') {
    return 'stopped';
  }
  return 'needs_you';
};

export const stateKeyOf = ({ state, delegation }: Params): RunGraphStateKey => {
  const phase = state.row.phase;
  if (phase === 'closed') {
    return state.status === 'completed' ? 'done' : 'stopped';
  }
  if (phase === 'done') {
    return 'done';
  }
  if (phase === 'failed') {
    return delegation?.outcome === 'timed_out' ? 'timed_out' : 'failed';
  }
  if (phase === 'running') {
    return 'running';
  }
  if (phase === 'skipped') {
    return 'skipped';
  }
  if (phase === 'queued') {
    return delegation?.state === 'awaiting_confirm' ? 'needs_approval' : 'queued';
  }
  return waitingKeyOf({ state });
};

import type { AgentStatus } from '@goodboy/types';
import type { LeadStopState } from '../auto/leadStopOf';

export type RunState = 'queued' | 'running' | 'needsYou' | 'stopped' | 'over';

export type RunFacts = Readonly<{
  status: AgentStatus;
  isLive: boolean;
  isAsking: boolean;
  isClosed: boolean;
  isEnded: boolean;
  lead: LeadStopState | null;
}>;

type LeadParams = {
  readonly lead: LeadStopState;
  readonly isEnded: boolean;
};

const leadRunStateOf = ({ lead, isEnded }: LeadParams): RunState => {
  switch (lead.stop) {
    case 'working':
      return 'running';
    case 'waitsForYou':
      return lead.reason === 'failed' && isEnded ? 'over' : 'needsYou';
    case 'stopped':
      return isEnded ? 'over' : 'stopped';
    case 'resting':
    case 'finished':
      return 'over';
    default: {
      const exhaustive: never = lead.stop;
      return exhaustive;
    }
  }
};

export const runStateOf = ({
  status,
  isLive,
  isAsking,
  isClosed,
  isEnded,
  lead,
}: RunFacts): RunState => {
  if (lead !== null) {
    return leadRunStateOf({ lead, isEnded });
  }
  if (isClosed) {
    return 'over';
  }
  if (isLive) {
    return isAsking ? 'needsYou' : 'running';
  }
  if (status === 'failed') {
    return isEnded ? 'over' : 'needsYou';
  }
  if (isAsking || status === 'blocked') {
    return 'needsYou';
  }
  if (status === 'completed' || status === 'skipped') {
    return 'over';
  }
  if (status === 'running') {
    return 'running';
  }
  if (status === 'pending') {
    return 'queued';
  }
  return isEnded ? 'over' : 'stopped';
};

import type { AutoDelegation } from '@goodboy/db';
import { agentCardOf } from '../agentCardOf';
import type { DelegationCardModel } from '../delegationCardOf';
import { textField } from '../readJson';
import type { TraceNode, TraceNodeState, TraceStep } from './traceTypes';

type Params = {
  readonly delegation: AutoDelegation;
  readonly card: DelegationCardModel;
  readonly step: TraceStep | null;
  readonly title: string;
  readonly fallbackNumber: number;
};

type StateParams = {
  readonly card: DelegationCardModel;
};

const stateOf = ({ card }: StateParams): TraceNodeState => {
  const verdict = agentCardOf({ card }).verdict?.word ?? null;
  switch (card.status.state) {
    case 'queued':
      return 'waiting';
    case 'confirming':
    case 'paused':
    case 'blocked':
    case 'timedOut':
      return 'needsYou';
    case 'starting':
    case 'running':
    case 'stopping':
      return 'running';
    case 'failed':
    case 'stopped':
    case 'returned':
      return 'notOk';
    case 'retried':
    case 'leadHandling':
      return 'waiting';
    case 'done':
      if (verdict === 'not ok') {
        return 'notOk';
      }
      return verdict === 'blocked' ? 'needsYou' : 'done';
    default: {
      const exhaustive: never = card.status.state;
      return exhaustive;
    }
  }
};

export const traceNodeOf = ({
  delegation,
  card,
  step,
  title,
  fallbackNumber,
}: Params): TraceNode => {
  const envelope = card.result?.envelope ?? null;
  return {
    key: delegation.id,
    delegation,
    card,
    step: step ?? { number: fallbackNumber, suffix: '', label: '' },
    isNumbered: step !== null,
    title,
    state: stateOf({ card }),
    said: agentCardOf({ card }).said,
    notes: envelope?.notes ?? [],
    planChange: textField({ source: delegation.request, key: 'planChange' }),
    createdAt: delegation.createdAt,
    settledAt: delegation.settledAt,
  };
};

import type { AutoDelegation } from '@goodboy/db';
import type { DelegationCardModel } from '../delegationCardOf';
import { textField } from '../readJson';
import { traceEnvelopeOf } from './traceEnvelopeOf';
import type { TraceNode, TraceNodeState, TraceStep } from './traceTypes';

type Params = {
  readonly delegation: AutoDelegation;
  readonly card: DelegationCardModel;
  readonly step: TraceStep;
  readonly title: string;
};

type StateParams = {
  readonly card: DelegationCardModel;
  readonly isNotOk: boolean;
};

const stateOf = ({ card, isNotOk }: StateParams): TraceNodeState => {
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
    case 'done':
      return isNotOk ? 'notOk' : 'done';
    default: {
      const exhaustive: never = card.status.state;
      return exhaustive;
    }
  }
};

const WORDS: Readonly<Record<TraceNodeState, string>> = {
  done: '',
  running: 'Running',
  notOk: 'not ok',
  needsYou: 'Needs you',
  waiting: 'Waiting',
};

export const traceNodeOf = ({ delegation, card, step, title }: Params): TraceNode => {
  const envelope = traceEnvelopeOf({ result: delegation.result });
  const isNotOk = envelope?.verdict === 'not_ok';
  const state = stateOf({ card, isNotOk });
  const isBlocked = envelope?.verdict === 'blocked' || card.status.state === 'blocked';
  const word = state === 'notOk' && card.status.state !== 'done' ? card.status.word : WORDS[state];
  const summary = card.result?.summary ?? null;
  return {
    key: delegation.id,
    delegationId: delegation.id,
    childAgentId: delegation.childAgentId,
    step,
    role: card.role,
    roleLabel: card.roleLabel,
    title,
    repo: textField({ source: delegation.target, key: 'mountName' }),
    state,
    word: isBlocked && state === 'needsYou' ? 'blocked' : word,
    isLive: card.status.isLive,
    said: envelope?.said ?? summary?.split('\n')[0] ?? null,
    needs: envelope?.needs ?? null,
    notes: envelope?.notes ?? [],
    changedFileCount: card.result?.changedFileCount ?? 0,
    checksText: card.result?.checksText ?? null,
    planChange: textField({ source: delegation.request, key: 'planChange' }),
    createdAt: delegation.createdAt,
    settledAt: delegation.settledAt,
  };
};

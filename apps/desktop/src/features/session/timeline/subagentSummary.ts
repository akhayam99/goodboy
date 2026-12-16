import type { RowPhase, RowState } from '../../workTreeModel/rowState';

type SubagentBucket =
  'asking' | 'waiting' | 'done' | 'running' | 'queued' | 'skipped' | 'closed' | 'failed';

const PHASE_BUCKET: Record<RowPhase, SubagentBucket> = {
  queued: 'queued',
  running: 'running',
  waiting: 'waiting',
  failed: 'failed',
  done: 'done',
  closed: 'closed',
  skipped: 'skipped',
};

export type SubagentFact = {
  readonly agentId: string;
  readonly state: RowState;
  readonly isAsking: boolean;
};

const bucketOf = ({ fact }: { readonly fact: SubagentFact }): SubagentBucket => {
  if (fact.state.phase === 'failed') {
    return 'failed';
  }
  if (fact.isAsking || (fact.state.ask != null && fact.state.ask.kind !== 'continue')) {
    return 'asking';
  }
  return PHASE_BUCKET[fact.state.phase];
};

export const isSubagentAttention = ({ fact }: { readonly fact: SubagentFact }): boolean => {
  const bucket = bucketOf({ fact });
  return bucket === 'asking' || bucket === 'failed';
};

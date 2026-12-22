import type { FactReads } from '../../shared/lib/factRead';
import type { ReadNeed } from './types';

type Params = {
  readonly needs: ReadonlyArray<ReadNeed> | undefined;
  readonly reads: FactReads;
};

type ReadState = 'ready' | 'waiting' | 'blocked';

type NeedParams = {
  readonly need: ReadNeed;
  readonly reads: FactReads;
};

const needStateOf = ({ need, reads }: NeedParams): ReadState => {
  if (need === 'git' || need === 'record') {
    const read = reads[need] ?? 'read';
    if (read === 'read') {
      return 'ready';
    }
    return read === 'reading' ? 'waiting' : 'blocked';
  }
  if (reads.host === 'reading') {
    return 'waiting';
  }
  if (reads.host === 'failed' && need === 'host') {
    return 'blocked';
  }
  return 'ready';
};

export const readStateOf = ({ needs, reads }: Params): ReadState => {
  if (needs === undefined) {
    return 'ready';
  }
  const states = needs.map((need) => needStateOf({ need, reads }));
  if (states.includes('blocked')) {
    return 'blocked';
  }
  return states.includes('waiting') ? 'waiting' : 'ready';
};

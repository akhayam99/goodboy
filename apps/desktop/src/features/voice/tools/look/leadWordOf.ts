import type { AutoTreeView } from '../../../../store/slices/auto-view/state';
import { autoRowFacts } from '../../../auto/autoRowFacts';

type Params = {
  readonly view: AutoTreeView;
};

export type LeadWord =
  'working' | 'needs you or paused' | 'failed' | 'idle, its last turn is done' | 'finished';

export const leadWordOf = ({ view }: Params): LeadWord => {
  const phase = autoRowFacts({ view })?.phase ?? 'running';
  if (phase === 'waiting') {
    return 'needs you or paused';
  }
  if (phase === 'failed') {
    return 'failed';
  }
  if (phase === 'done') {
    return 'idle, its last turn is done';
  }
  return phase === 'closed' ? 'finished' : 'working';
};

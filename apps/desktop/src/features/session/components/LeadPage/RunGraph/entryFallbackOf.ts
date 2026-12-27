import type { Agent } from '@goodboy/types';
import type { WorkEntry } from '../../../work/workTypes';

type Params = {
  readonly entry: Pick<WorkEntry, 'isAnsweredBelow' | 'isLive' | 'state' | 'rows'>;
  readonly leadPhrase: string | null;
  readonly lead: Pick<Agent, 'stoppedBy'>;
};

export const entryFallbackOf = ({ entry, leadPhrase, lead }: Params): string | null => {
  const { isAnsweredBelow, isLive, state, rows } = entry;
  if (isAnsweredBelow) {
    return 'Answered with the next request.';
  }
  if (isLive) {
    return rows.length === 0 && state === 'running' ? 'The Lead reads your request.' : leadPhrase;
  }
  if (state === 'stopped') {
    return lead.stoppedBy === 'you' ? 'You stopped it.' : 'It was stopped.';
  }
  return 'The Lead wrote no answer.';
};

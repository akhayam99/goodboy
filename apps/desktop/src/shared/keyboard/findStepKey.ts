import { eventMatches } from './dispatcher';
import { SHORTCUTS } from './registry';

export type FindStepKey = 'next' | 'previous' | null;

type Params = {
  readonly event: KeyboardEvent;
};

export const findStepKey = ({ event }: Params): FindStepKey => {
  if (event.type !== 'keydown') {
    return null;
  }
  if (eventMatches({ event, entry: SHORTCUTS['find.next'] })) {
    return 'next';
  }
  return eventMatches({ event, entry: SHORTCUTS['find.previous'] }) ? 'previous' : null;
};

import type { CalendarSourceFailure } from '@goodboy/types';
import type { ConnectionState } from './connectionState';
import { connectedStateOf } from './connectedStateOf';

type Params = {
  readonly failure: CalendarSourceFailure | null;
};

export const calendarStateOf = ({ failure }: Params): ConnectionState => {
  const connected = connectedStateOf();
  if (failure === null) {
    return connected;
  }
  return failure.kind === 'no_access'
    ? { ...connected, word: 'Access is off', tone: 'danger' }
    : { ...connected, word: "Couldn't read it", wordTone: 'neutral' };
};

import type { ReminderEntry } from '@goodboy/types';
import { reminderWhenOf } from '../calendar/reminderWhenOf';
import { captureAtOf } from './captureAtOf';
import { captureDayOf } from './captureDayOf';
import { captureWhenOf } from './captureWhenOf';

type Params = {
  readonly entry: ReminderEntry;
  readonly now: number;
};

export const noteWhenOf = ({ entry, now }: Params): string => {
  const at = captureAtOf({ entry });
  if (entry.trigger !== 'time' && entry.trigger !== 'none') {
    return reminderWhenOf({ reminder: entry, now });
  }
  if (at === null) {
    return '';
  }
  const day = captureDayOf({ at, now });
  return at <= now && day !== 'Today' ? day : captureWhenOf({ at, now });
};

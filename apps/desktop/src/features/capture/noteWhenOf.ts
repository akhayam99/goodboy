import type { ReminderEntry } from '@goodboy/types';
import { reminderWhenOf } from '../calendar/reminderWhenOf';
import { captureAtOf } from './captureAtOf';
import { captureDayOf } from './captureDayOf';
import { captureWhenOf } from './captureWhenOf';
import { repeatStateOf } from './repeat/repeatStateOf';

type Params = {
  readonly entry: ReminderEntry;
  readonly now: number;
};

const MANY_MISSED = 100;

export const noteWhenOf = ({ entry, now }: Params): string => {
  const at = captureAtOf({ entry, now });
  if (entry.trigger !== 'time' && entry.trigger !== 'none') {
    return reminderWhenOf({ reminder: entry, now });
  }
  if (at === null) {
    return '';
  }
  const day = captureDayOf({ at, now });
  const missed = repeatStateOf({ entry, now })?.missed ?? 0;
  if (missed > 1 && at <= now) {
    return `${day}, missed ${missed >= MANY_MISSED ? `${MANY_MISSED - 1}+` : missed}`;
  }
  return at <= now && day !== 'Today' ? day : captureWhenOf({ at, now });
};

import type { ReminderEntry } from '@goodboy/types';
import { repeatStateOf } from './repeat/repeatStateOf';

type Params = {
  readonly entry: Pick<ReminderEntry, 'dueAt' | 'snoozedUntil' | 'repeatRule'>;
  readonly now: number;
};

export const captureAtOf = ({ entry, now }: Params): number | null => {
  const dueAt = repeatStateOf({ entry, now })?.at ?? entry.dueAt ?? 0;
  const at = Math.max(dueAt, entry.snoozedUntil ?? 0);
  return at === 0 ? null : at;
};

import type { ReminderEntry } from '@goodboy/types';
import { dueSinceOf } from './dueSinceOf';

type Params = {
  readonly entries: ReadonlyArray<ReminderEntry>;
  readonly now: number;
};

type EntryParams = {
  readonly entry: ReminderEntry;
  readonly now: number;
};

const isDue = ({ entry, now }: EntryParams): boolean => {
  if (entry.kind !== 'reminder' || entry.doneAt !== null) {
    return false;
  }
  if (entry.dueAt === null || entry.dueAt > now) {
    return false;
  }
  return entry.snoozedUntil === null || entry.snoozedUntil <= now;
};

export const dueCapturesOf = ({ entries, now }: Params): ReadonlyArray<ReminderEntry> =>
  entries
    .filter((entry) => isDue({ entry, now }))
    .sort((left, right) => {
      const gap = dueSinceOf({ entry: left }) - dueSinceOf({ entry: right });
      return gap === 0 ? left.id.localeCompare(right.id) : gap;
    });

import type { ReminderEntry } from '@goodboy/types';
import { captureAtOf } from './captureAtOf';

type Params = {
  readonly entries: ReadonlyArray<ReminderEntry>;
  readonly now: number;
};

type EntryParams = {
  readonly entry: ReminderEntry;
  readonly now: number;
};

const isDue = ({ entry, now }: EntryParams): boolean => {
  const at = captureAtOf({ entry, now });
  return entry.doneAt === null && at !== null && at <= now;
};

export const dueCapturesOf = ({ entries, now }: Params): ReadonlyArray<ReminderEntry> =>
  entries
    .filter((entry) => isDue({ entry, now }))
    .sort((left, right) => {
      const gap =
        (captureAtOf({ entry: left, now }) ?? 0) - (captureAtOf({ entry: right, now }) ?? 0);
      return gap === 0 ? left.id.localeCompare(right.id) : gap;
    });

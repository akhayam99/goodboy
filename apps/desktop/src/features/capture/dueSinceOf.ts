import type { ReminderEntry } from '@goodboy/types';

type Params = {
  readonly entry: ReminderEntry;
};

export const dueSinceOf = ({ entry }: Params): number =>
  Math.max(entry.dueAt ?? 0, entry.snoozedUntil ?? 0);

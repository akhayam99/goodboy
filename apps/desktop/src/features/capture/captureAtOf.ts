import type { ReminderEntry } from '@goodboy/types';

type Params = {
  readonly entry: Pick<ReminderEntry, 'dueAt' | 'snoozedUntil'>;
};

export const captureAtOf = ({ entry }: Params): number | null => {
  const at = Math.max(entry.dueAt ?? 0, entry.snoozedUntil ?? 0);
  return at === 0 ? null : at;
};

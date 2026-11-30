import type { ReminderEntry } from '@goodboy/types';

type Params = {
  readonly entry: ReminderEntry;
  readonly now: number;
};

export const isCaptureOverdue = ({ entry, now }: Params): boolean => {
  if (entry.kind === 'note' || entry.doneAt !== null) {
    return false;
  }
  const at = entry.snoozedUntil ?? entry.dueAt;
  return at !== null && at < now;
};

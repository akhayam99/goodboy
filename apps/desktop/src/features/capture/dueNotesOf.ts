import type { ReminderEntry } from '@goodboy/types';
import { dayStartOf } from '../calendar/dayStartOf';
import { captureAtOf } from './captureAtOf';
import { dueCapturesOf } from './dueCapturesOf';

export type DueNotes = Readonly<{
  late: ReadonlyArray<ReminderEntry>;
  today: ReadonlyArray<ReminderEntry>;
}>;

type Params = {
  readonly entries: ReadonlyArray<ReminderEntry>;
  readonly now: number;
};

export const dueNotesOf = ({ entries, now }: Params): DueNotes => {
  const late = dueCapturesOf({ entries, now });
  const dueTonight = dueCapturesOf({ entries, now: dayStartOf({ at: now, dayOffset: 1 }) - 1 });
  return {
    late: [...late].reverse(),
    today: dueTonight.filter((entry) => (captureAtOf({ entry, now }) ?? 0) > now),
  };
};

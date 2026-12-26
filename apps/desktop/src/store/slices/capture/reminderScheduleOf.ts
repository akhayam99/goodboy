import type { ReminderSchedule } from '@goodboy/db';
import type { ReminderEntry } from '@goodboy/types';

type Params = {
  readonly entry: ReminderEntry;
};

export const reminderScheduleOf = ({ entry }: Params): ReminderSchedule => ({
  kind: entry.kind,
  trigger: entry.trigger,
  dueAt: entry.dueAt,
  snoozedUntil: entry.snoozedUntil,
  repeatRule: entry.repeatRule,
});

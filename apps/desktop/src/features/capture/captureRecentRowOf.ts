import type { ReminderEntry, ReminderId, ReminderKind } from '@goodboy/types';
import { reminderWhenOf } from '../calendar/reminderWhenOf';
import { isCaptureOverdue } from './isCaptureOverdue';

export type CaptureRecentRow = Readonly<{
  id: ReminderId;
  kind: ReminderKind;
  text: string;
  when: string;
  isDone: boolean;
  isOverdue: boolean;
}>;

type Params = {
  readonly entry: ReminderEntry;
  readonly now: number;
};

export const captureRecentRowOf = ({ entry, now }: Params): CaptureRecentRow => {
  const isDone = entry.doneAt !== null;
  return {
    id: entry.id,
    kind: entry.kind,
    text: entry.text,
    when: isDone ? '' : reminderWhenOf({ reminder: entry, now }),
    isDone,
    isOverdue: isCaptureOverdue({ entry, now }),
  };
};

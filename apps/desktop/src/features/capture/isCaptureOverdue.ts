import type { ReminderEntry } from '@goodboy/types';
import { captureAtOf } from './captureAtOf';

type Params = {
  readonly entry: ReminderEntry;
  readonly now: number;
};

export const isCaptureOverdue = ({ entry, now }: Params): boolean => {
  const at = captureAtOf({ entry, now });
  return entry.doneAt === null && at !== null && at <= now;
};

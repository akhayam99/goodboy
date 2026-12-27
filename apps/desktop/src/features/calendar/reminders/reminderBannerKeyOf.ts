import type { ReminderEntry } from '@goodboy/types';
import { captureAtOf } from '../../capture/captureAtOf';

type Params = {
  readonly entry: ReminderEntry;
  readonly now: number;
};

export const reminderBannerKeyOf = ({ entry, now }: Params): string =>
  `${entry.id}:${captureAtOf({ entry, now }) ?? 0}`;

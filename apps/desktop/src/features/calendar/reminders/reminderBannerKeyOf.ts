import type { ReminderEntry } from '@goodboy/types';
import { dueSinceOf } from '../../capture/dueSinceOf';

type Params = {
  readonly entry: ReminderEntry;
};

export const reminderBannerKeyOf = ({ entry }: Params): string =>
  `${entry.id}:${dueSinceOf({ entry })}`;

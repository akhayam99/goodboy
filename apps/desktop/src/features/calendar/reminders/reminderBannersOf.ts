import type { ReminderEntry } from '@goodboy/types';
import { dueCapturesOf } from '../../capture/dueCapturesOf';
import { captureAtOf } from '../../capture/captureAtOf';
import { reminderBannerKeyOf } from './reminderBannerKeyOf';

export type ReminderBanner = Readonly<{
  keys: ReadonlyArray<string>;
  title: string;
  body: string;
}>;

type Params = {
  readonly entries: ReadonlyArray<ReminderEntry>;
  readonly now: number;
  readonly launchedAt: number;
  readonly seenKeys: ReadonlySet<string>;
  readonly isHeld: boolean;
};

const TITLE = 'Reminder';

export const reminderBannersOf = ({
  entries,
  now,
  launchedAt,
  seenKeys,
  isHeld,
}: Params): ReadonlyArray<ReminderBanner> => {
  if (isHeld) {
    return [];
  }
  const fresh = dueCapturesOf({ entries, now }).filter(
    (entry) =>
      (captureAtOf({ entry, now }) ?? 0) > launchedAt &&
      !seenKeys.has(reminderBannerKeyOf({ entry, now })),
  );
  if (fresh.length === 0) {
    return [];
  }
  if (fresh.length === 1) {
    const [only] = fresh;
    return only === undefined
      ? []
      : [{ keys: [reminderBannerKeyOf({ entry: only, now })], title: TITLE, body: only.text }];
  }
  return [
    {
      keys: fresh.map((entry) => reminderBannerKeyOf({ entry, now })),
      title: `${fresh.length} reminders are due`,
      body: fresh.map((entry) => entry.text).join(', '),
    },
  ];
};

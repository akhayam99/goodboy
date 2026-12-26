import type { ProviderId, ReminderEntry, ReminderId } from '@goodboy/types';
import { dayStartOf } from '../../calendar/dayStartOf';
import { captureAtOf } from '../../capture/captureAtOf';
import type { ProviderReturn } from './providerReturnsOf';
import type { NextMeeting } from '../reads/nextMeetingsOf';

type AheadBase = Readonly<{
  id: string;
  atMs: number;
}>;

export type AheadRow =
  | (AheadBase & Readonly<{ kind: 'meeting'; meeting: NextMeeting }>)
  | (AheadBase & Readonly<{ kind: 'reminder'; reminderId: ReminderId; title: string }>)
  | (AheadBase & Readonly<{ kind: 'provider'; providerId: ProviderId }>);

export type Ahead = Readonly<{
  day: 'today' | 'tomorrow';
  rows: ReadonlyArray<AheadRow>;
}>;

type Params = {
  readonly meetings: ReadonlyArray<NextMeeting>;
  readonly reminders: ReadonlyArray<ReminderEntry>;
  readonly returns: ReadonlyArray<ProviderReturn>;
  readonly now: number;
};

export const aheadOf = ({ meetings, reminders, returns, now }: Params): Ahead => {
  const rows: ReadonlyArray<AheadRow> = [
    ...meetings.map((meeting): AheadRow => ({
      kind: 'meeting',
      id: `meeting:${meeting.id}`,
      atMs: meeting.startAt,
      meeting,
    })),
    ...reminders.flatMap((entry): ReadonlyArray<AheadRow> => {
      const at = captureAtOf({ entry, now });
      return entry.kind !== 'reminder' ||
        entry.doneAt !== null ||
        entry.dueAt === null ||
        at === null ||
        at <= now
        ? []
        : [
            {
              kind: 'reminder',
              id: `reminder:${entry.id}`,
              atMs: at,
              reminderId: entry.id,
              title: entry.text,
            },
          ];
    }),
    ...returns.map(({ providerId, atMs }): AheadRow => ({
      kind: 'provider',
      id: `provider:${providerId}`,
      atMs,
      providerId,
    })),
  ];
  const midnight = dayStartOf({ at: now, dayOffset: 1 });
  const end = dayStartOf({ at: now, dayOffset: 2 });
  const sorted = [...rows].sort((left, right) => left.atMs - right.atMs);
  const today = sorted.filter((row) => row.atMs < midnight);
  return today.length > 0
    ? { day: 'today', rows: today }
    : {
        day: 'tomorrow',
        rows: sorted.filter((row) => row.atMs >= midnight && row.atMs < end),
      };
};

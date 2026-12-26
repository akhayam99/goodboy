import type { ProviderId } from '@goodboy/types';
import type { NextMeeting } from '../reads/nextMeetingsOf';
import type { Ahead } from './aheadOf';

type Params = {
  readonly ahead: Ahead;
};

export type DayFact =
  | Readonly<{ kind: 'meeting-now'; meeting: NextMeeting }>
  | Readonly<{ kind: 'free-until'; atMs: number }>
  | Readonly<{ kind: 'reminder'; atMs: number }>
  | Readonly<{ kind: 'provider-back'; atMs: number; providerId: ProviderId }>;

export const dayFactOf = ({ ahead }: Params): DayFact | null => {
  if (ahead.day !== 'today') {
    return null;
  }
  const meeting = ahead.rows.find((row) => row.kind === 'meeting');
  if (meeting !== undefined) {
    return meeting.meeting.isNow
      ? { kind: 'meeting-now', meeting: meeting.meeting }
      : { kind: 'free-until', atMs: meeting.atMs };
  }
  const [first] = ahead.rows;
  if (first === undefined || first.kind === 'meeting') {
    return null;
  }
  return first.kind === 'reminder'
    ? { kind: 'reminder', atMs: first.atMs }
    : { kind: 'provider-back', atMs: first.atMs, providerId: first.providerId };
};

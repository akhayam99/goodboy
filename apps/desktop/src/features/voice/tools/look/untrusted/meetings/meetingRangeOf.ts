import { dayStartOf } from '../../../../../calendar/dayStartOf';

type Params = {
  readonly range: string | null;
  readonly now: number;
};

type MeetingRange = {
  readonly from: number;
  readonly to: number;
};

const DAYS: ReadonlyMap<string, MeetingRange> = new Map([
  ['today', { from: 0, to: 1 }],
  ['yesterday', { from: -1, to: 0 }],
  ['week', { from: -7, to: 1 }],
  ['month', { from: -31, to: 1 }],
]);

export const meetingRangeOf = ({ range, now }: Params): MeetingRange => {
  const days = range === null ? undefined : DAYS.get(range);
  return days === undefined
    ? { from: 0, to: Number.MAX_SAFE_INTEGER }
    : {
        from: dayStartOf({ at: now, dayOffset: days.from }),
        to: dayStartOf({ at: now, dayOffset: days.to }),
      };
};

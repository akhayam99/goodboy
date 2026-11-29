import type { WeekGridDay } from '@goodboy/ui';
import { formatClock } from '../../shared/utils/time/formatClock';
import { dayStartOf } from './dayStartOf';

export type CalendarWindow = {
  readonly fromMinute: number;
  readonly toMinute: number;
  readonly scrollToMinute: number;
  readonly nowMinute: number | null;
  readonly nowLabel: string | null;
};

type Params = {
  readonly days: ReadonlyArray<WeekGridDay>;
  readonly now: number;
};

const MINUTE_MS = 60_000;
const HOUR_MINUTES = 60;
const DAY_MINUTES = 24 * HOUR_MINUTES;
const FIRST_MINUTE = 7 * HOUR_MINUTES;
const LAST_MINUTE = 21 * HOUR_MINUTES;
const WORKDAY_START_MINUTE = 8 * HOUR_MINUTES;

type MinuteParams = {
  readonly minute: number;
};

const hourFloorOf = ({ minute }: MinuteParams): number =>
  Math.floor(minute / HOUR_MINUTES) * HOUR_MINUTES;

const hourCeilOf = ({ minute }: MinuteParams): number =>
  Math.ceil(minute / HOUR_MINUTES) * HOUR_MINUTES;

export const calendarWindowOf = ({ days, now }: Params): CalendarWindow => {
  const blocks = days.flatMap((day) => day.blocks);
  const isTodayShown = days.some((day) => day.isToday);
  const nowMinute = isTodayShown ? Math.round((now - dayStartOf({ at: now })) / MINUTE_MS) : null;
  const starts = blocks.map((block) => block.startMinute);
  const ends = blocks.map((block) => block.endMinute);
  const nowEdges = nowMinute === null ? [] : [nowMinute];
  const fromMinute = Math.max(
    0,
    hourFloorOf({ minute: Math.min(FIRST_MINUTE, ...starts, ...nowEdges) }),
  );
  const toMinute = Math.min(
    DAY_MINUTES,
    hourCeilOf({ minute: Math.max(LAST_MINUTE, ...ends, ...nowEdges.map((minute) => minute + 1)) }),
  );
  const firstStart = starts.length === 0 ? null : Math.min(...starts);
  const anchor = nowMinute ?? firstStart ?? WORKDAY_START_MINUTE + HOUR_MINUTES;
  return {
    fromMinute,
    toMinute,
    scrollToMinute: Math.max(fromMinute, hourFloorOf({ minute: anchor }) - HOUR_MINUTES),
    nowMinute,
    nowLabel: nowMinute === null ? null : formatClock({ at: now }),
  };
};

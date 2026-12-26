import { CAL_LINE_MINUTES, type WeekGridDay } from '@goodboy/ui';
import { formatClock } from '../../shared/utils/time/formatClock';
import { dayStartOf } from './dayStartOf';
import { scrollMinuteOf } from './scrollMinuteOf';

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
  const lines = days.flatMap((day) => day.lines ?? []);
  const starts = [...blocks.map((block) => block.startMinute), ...lines.map((line) => line.minute)];
  const ends = [
    ...blocks.map((block) => block.endMinute),
    ...lines.map((line) => line.minute + CAL_LINE_MINUTES),
  ];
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
  return {
    fromMinute,
    toMinute,
    scrollToMinute: scrollMinuteOf({ firstStartMinute: firstStart, nowMinute, fromMinute }),
    nowMinute,
    nowLabel: nowMinute === null ? null : formatClock({ at: now }),
  };
};

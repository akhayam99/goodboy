import { DAYS_IN_WEEK, DEFAULT_DUE_HOUR, HOUR_MS, MINUTE_MS } from './captureParseConstants';
import type { Clock, DayMatch, DueResult, Relative } from './captureParseTypes';
import { DAY_PART_HOURS } from './captureVocabulary';
import { daysUntilDateOf } from './daysUntilDateOf';

type Params = {
  readonly now: number;
  readonly relative: Relative | null;
  readonly day: DayMatch | null;
  readonly clock: Clock | null;
};

type AtParams = {
  readonly now: number;
  readonly offset: number;
  readonly hour: number;
  readonly minute: number;
};

type Rule = 'keep' | 'day' | 'week';

type PlanParams = {
  readonly relative: Relative | null;
  readonly day: DayMatch | null;
  readonly now: number;
};

type Plan = {
  readonly offset: number;
  readonly rule: Rule;
};

type ClockParams = Omit<Params, 'relative'> & {
  readonly isToday: boolean;
};

type NowParams = {
  readonly now: number;
};

const HALF_DAY = 12;
const FIRST_MORNING_HOUR = 8;
const LAST_HOUR = 23;
const LAST_MINUTE = 59;

const atOf = ({ now, offset, hour, minute }: AtParams): number => {
  const date = new Date(now);
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + offset,
    hour,
    minute,
  ).getTime();
};

const dayPlanOf = ({ relative, day, now }: PlanParams): Plan => {
  if (relative !== null) {
    return { offset: relative.amount, rule: 'keep' };
  }
  if (day === null) {
    return { offset: 0, rule: 'day' };
  }
  if (day.kind === 'offset') {
    return { offset: day.days, rule: day.days === 0 ? 'day' : 'keep' };
  }
  if (day.kind === 'date') {
    const offset = daysUntilDateOf({ now, date: day });
    return { offset, rule: offset === 0 ? 'day' : 'keep' };
  }
  const gap = (day.weekday - new Date(now).getDay() + DAYS_IN_WEEK) % DAYS_IN_WEEK;
  if (gap === 0) {
    return day.isNext ? { offset: DAYS_IN_WEEK, rule: 'keep' } : { offset: 0, rule: 'week' };
  }
  return { offset: gap, rule: 'keep' };
};

const nextHourOf = ({ now }: NowParams): Clock => {
  const hour = new Date(now).getHours() + 1;
  return hour > LAST_HOUR
    ? { hour: LAST_HOUR, minute: LAST_MINUTE, isAmbiguous: false }
    : { hour, minute: 0, isAmbiguous: false };
};

const clockFor = ({ clock, day, now, isToday }: ClockParams): Clock => {
  const part = day?.part ?? null;
  if (clock === null) {
    const partHour = part === null ? undefined : DAY_PART_HOURS.get(part);
    const isPartAhead =
      partHour !== undefined &&
      (!isToday || atOf({ now, offset: 0, hour: partHour, minute: 0 }) > now);
    if (isPartAhead) {
      return { hour: partHour, minute: 0, isAmbiguous: false };
    }
    return isToday
      ? nextHourOf({ now })
      : { hour: DEFAULT_DUE_HOUR, minute: 0, isAmbiguous: false };
  }
  if (part === null) {
    return clock;
  }
  const isAfternoon = part !== 'morning' && clock.hour >= 1 && clock.hour < HALF_DAY;
  return {
    hour: isAfternoon ? clock.hour + HALF_DAY : clock.hour,
    minute: clock.minute,
    isAmbiguous: false,
  };
};

export const dueAtOf = ({ now, relative, day, clock }: Params): DueResult | null => {
  if (relative !== null && relative.unit !== 'days') {
    const unitMs = relative.unit === 'minutes' ? MINUTE_MS : HOUR_MS;
    const from = Math.floor(now / MINUTE_MS) * MINUTE_MS;
    return { dueAt: from + relative.amount * unitMs, isMoved: false, ambiguity: null };
  }
  if (relative === null && day === null && clock === null) {
    return null;
  }
  const { offset, rule } = dayPlanOf({ relative, day, now });
  const effective = clockFor({
    clock,
    day: relative === null ? day : null,
    now,
    isToday: offset === 0 && relative === null && day !== null && rule === 'day',
  });
  const { hour, minute, isAmbiguous } = effective;
  const morningAt = atOf({ now, offset, hour, minute });
  const eveningAt = atOf({ now, offset, hour: hour + HALF_DAY, minute });
  const isEarly = isAmbiguous && hour < FIRST_MORNING_HOUR;
  const wanted = isEarly && offset > 0 ? eveningAt : morningAt;
  const ahead = [wanted, ...(isAmbiguous && offset === 0 ? [eveningAt] : [])].find(
    (time) => time > now,
  );
  if (ahead !== undefined || rule === 'keep') {
    return {
      dueAt: ahead ?? wanted,
      isMoved: false,
      ambiguity: isAmbiguous && (isEarly || offset === 0) ? { morningAt, eveningAt } : null,
    };
  }
  const movedTo = offset + (rule === 'day' ? 1 : DAYS_IN_WEEK);
  const moved = {
    morningAt: atOf({ now, offset: movedTo, hour, minute }),
    eveningAt: atOf({ now, offset: movedTo, hour: hour + HALF_DAY, minute }),
  };
  return {
    dueAt: isEarly ? moved.eveningAt : moved.morningAt,
    isMoved: true,
    ambiguity: isAmbiguous ? moved : null,
  };
};

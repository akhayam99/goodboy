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

type TimesParams = {
  readonly on: number;
};

const HALF_DAY = 12;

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
    return { offset: day.days, rule: 'keep' };
  }
  if (day.kind === 'date') {
    return { offset: daysUntilDateOf({ now, date: day }), rule: 'keep' };
  }
  const gap = (day.weekday - new Date(now).getDay() + DAYS_IN_WEEK) % DAYS_IN_WEEK;
  if (gap === 0) {
    return day.isNext ? { offset: DAYS_IN_WEEK, rule: 'keep' } : { offset: 0, rule: 'week' };
  }
  return { offset: gap, rule: 'keep' };
};

const clockFor = ({ clock, day, now }: Omit<Params, 'relative'>): Clock => {
  const part = day?.kind === 'offset' ? day.part : null;
  if (clock === null) {
    const partHour = part === null ? undefined : DAY_PART_HOURS.get(part);
    if (partHour !== undefined) {
      return { hour: partHour, minute: 0, isAmbiguous: false };
    }
    const isToday =
      (day?.kind === 'offset' && day.days === 0) ||
      (day?.kind === 'date' && daysUntilDateOf({ now, date: day }) === 0);
    const hour = isToday ? new Date(now).getHours() + 1 : DEFAULT_DUE_HOUR;
    return { hour, minute: 0, isAmbiguous: false };
  }
  if (part === 'evening' && clock.hour >= 1 && clock.hour < HALF_DAY) {
    return { hour: clock.hour + HALF_DAY, minute: clock.minute, isAmbiguous: false };
  }
  if (part !== null) {
    return { ...clock, isAmbiguous: false };
  }
  return clock;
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
  const effective = clockFor({ clock, day: relative === null ? day : null, now });
  const { offset, rule } = dayPlanOf({ relative, day, now });
  const hours = effective.isAmbiguous
    ? [effective.hour, effective.hour + HALF_DAY]
    : [effective.hour];
  const timesOn = ({ on }: TimesParams): ReadonlyArray<number> =>
    hours.map((hour) => atOf({ now, offset: on, hour, minute: effective.minute }));
  const sameDay = timesOn({ on: offset }).find((time) => time > now);
  let chosenOffset = offset;
  let dueAt = sameDay ?? timesOn({ on: offset })[0] ?? now;
  let isMoved = false;
  if (sameDay === undefined && rule !== 'keep') {
    chosenOffset = offset + (rule === 'day' ? 1 : DAYS_IN_WEEK);
    dueAt = timesOn({ on: chosenOffset })[0] ?? now;
    isMoved = true;
  }
  const ambiguity = effective.isAmbiguous
    ? {
        morningAt: atOf({
          now,
          offset: chosenOffset,
          hour: effective.hour,
          minute: effective.minute,
        }),
        eveningAt: atOf({
          now,
          offset: chosenOffset,
          hour: effective.hour + HALF_DAY,
          minute: effective.minute,
        }),
      }
    : null;
  return { dueAt, isMoved, ambiguity };
};

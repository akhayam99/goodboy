import { clockOnDay } from '../repeat/clockOnDay';
import { isRepeatDay } from '../repeat/isRepeatDay';
import { nextRepeatAt } from '../repeat/nextRepeatAt';
import type { RepeatPattern } from '../repeat/repeatRule';
import { DEFAULT_DUE_HOUR } from './captureParseConstants';
import type { Clock, ClockAmbiguity, RepeatMention } from './captureParseTypes';
import { DAY_PART_HOURS } from './captureVocabulary';

type Params = {
  readonly mention: RepeatMention;
  readonly clock: Clock | null;
  readonly startsAt: number | null;
  readonly now: number;
};

type ClockParams = Pick<Params, 'mention' | 'clock'>;

type PatternParams = {
  readonly mention: RepeatMention;
  readonly base: Date;
};

export type RepeatDue = Readonly<{
  dueAt: number;
  pattern: RepeatPattern;
  ambiguity: ClockAmbiguity | null;
}>;

const HOUR_MINUTES = 60;
const HALF_DAY = 12;
const FIRST_MORNING_HOUR = 8;

const minutesOf = ({ mention, clock }: ClockParams): number => {
  const partHour = mention.part === undefined ? undefined : DAY_PART_HOURS.get(mention.part);
  if (clock === null) {
    return (partHour ?? DEFAULT_DUE_HOUR) * HOUR_MINUTES;
  }
  const { hour, minute, isAmbiguous } = clock;
  const isAfternoon =
    hour >= 1 &&
    hour < HALF_DAY &&
    (mention.part === undefined
      ? isAmbiguous && hour < FIRST_MORNING_HOUR
      : mention.part !== 'morning');
  return (isAfternoon ? hour + HALF_DAY : hour) * HOUR_MINUTES + minute;
};

const patternOf = ({ mention, base }: PatternParams): RepeatPattern => {
  switch (mention.kind) {
    case 'day':
    case 'weekday':
      return { kind: mention.kind };
    case 'week':
      return { kind: 'week', weekday: mention.weekday ?? base.getDay() };
    case 'weeks': {
      const every = mention.every ?? 1;
      return every === 1
        ? { kind: 'week', weekday: mention.weekday ?? base.getDay() }
        : { kind: 'weeks', every };
    }
    case 'month':
      return { kind: 'month', date: mention.date ?? base.getDate() };
    case 'year':
      return {
        kind: 'year',
        month: mention.month ?? base.getMonth() + 1,
        date: mention.date ?? base.getDate(),
      };
    default: {
      const unreachable: never = mention.kind;
      return unreachable;
    }
  }
};

export const repeatDueOf = ({ mention, clock, startsAt, now }: Params): RepeatDue | null => {
  const base = new Date(startsAt ?? now);
  const pattern = patternOf({ mention, base });
  const minutes = minutesOf({ mention, clock });
  const first: RepeatPattern =
    pattern.kind === 'weeks' && mention.weekday !== undefined
      ? { kind: 'week', weekday: mention.weekday }
      : pattern;
  const isStartRight =
    startsAt !== null && isRepeatDay({ pattern: first, anchor: base, day: base });
  const dueAt = isStartRight
    ? clockOnDay({ day: base, minutes })
    : nextRepeatAt({ rule: { ...first, minutes }, dueAt: startsAt ?? now, after: startsAt ?? now });
  if (dueAt === null) {
    return null;
  }
  const isAsked = clock?.isAmbiguous === true && mention.part === undefined;
  const morning = (clock?.hour ?? 0) * HOUR_MINUTES + (clock?.minute ?? 0);
  const day = new Date(dueAt);
  return {
    dueAt,
    pattern,
    ambiguity:
      isAsked && morning < FIRST_MORNING_HOUR * HOUR_MINUTES
        ? {
            morningAt: clockOnDay({ day, minutes: morning }),
            eveningAt: clockOnDay({ day, minutes: morning + HALF_DAY * HOUR_MINUTES }),
          }
        : null,
  };
};

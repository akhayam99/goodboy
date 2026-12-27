import { dayStartOf } from '../calendar/dayStartOf';
import { dayMinutesOf } from './dayMinutesOf';
import type { NoteChoice } from './noteChoice';
import { noteRepeatOf } from './noteRepeatOf';
import { DEFAULT_DUE_HOUR } from './parse/captureParseConstants';
import type { ClockAmbiguity, ParsedCapture } from './parse/captureParseTypes';
import { clockOnDay } from './repeat/clockOnDay';
import { nextRepeatAt } from './repeat/nextRepeatAt';
import type { RepeatPattern } from './repeat/repeatRule';
import { repeatValueOf } from './repeat/repeatValueOf';

export type NoteDue = Readonly<{
  at: number;
  isMoved: boolean;
  other: number | null;
  repeatRule: string | null;
}>;

type Params = {
  readonly parsed: Pick<
    ParsedCapture,
    'dueAt' | 'hasDay' | 'isDueMoved' | 'clockAmbiguity' | 'repeat'
  >;
  readonly choice: NoteChoice;
  readonly now: number;
};

type OtherParams = {
  readonly at: number;
  readonly ambiguity: ClockAmbiguity | null;
};

type RepeatedParams = Params & {
  readonly dueAt: number;
  readonly pattern: RepeatPattern;
};

const HOUR_MINUTES = 60;

const otherOf = ({ at, ambiguity }: OtherParams): number | null => {
  if (ambiguity === null) {
    return null;
  }
  const morning = dayMinutesOf({ at: ambiguity.morningAt });
  const evening = dayMinutesOf({ at: ambiguity.eveningAt });
  return dayMinutesOf({ at }) === morning ? evening : morning;
};

const repeatedOf = ({ parsed, dueAt, pattern, choice, now }: RepeatedParams): NoteDue => {
  const minutes = choice.minutes ?? dayMinutesOf({ at: dueAt });
  const day = choice.day === null ? null : new Date(choice.day);
  const chosen = day === null ? pattern : noteRepeatOf({ pattern, day });
  const rule = { ...chosen, minutes };
  const wanted = day === null ? dueAt : clockOnDay({ day, minutes });
  const isKept = wanted > now && (day !== null || choice.minutes === null);
  const at = isKept ? wanted : (nextRepeatAt({ rule, dueAt: wanted, after: now }) ?? wanted);
  return {
    at,
    isMoved: false,
    other: choice.minutes === null ? otherOf({ at, ambiguity: parsed.clockAmbiguity }) : null,
    repeatRule: repeatValueOf({ rule }),
  };
};

export const noteDueOf = ({ parsed, choice, now }: Params): NoteDue | null => {
  const { dueAt, hasDay, isDueMoved, clockAmbiguity } = parsed;
  if (choice.isOff || (dueAt === null && choice.day === null && choice.minutes === null)) {
    return null;
  }
  if (dueAt !== null && parsed.repeat !== null && !choice.isRepeatOff) {
    return repeatedOf({ parsed, dueAt, pattern: parsed.repeat, choice, now });
  }
  if (dueAt !== null && choice.day === null && choice.minutes === null) {
    return {
      repeatRule: null,
      at: dueAt,
      isMoved: isDueMoved,
      other: otherOf({ at: dueAt, ambiguity: clockAmbiguity }),
    };
  }
  const minutes =
    choice.minutes ??
    (dueAt === null ? DEFAULT_DUE_HOUR * HOUR_MINUTES : dayMinutesOf({ at: dueAt }));
  const hasOwnDay = choice.day !== null || (dueAt !== null && hasDay);
  const day = choice.day ?? (dueAt !== null && hasDay ? dayStartOf({ at: dueAt }) : now);
  const at = clockOnDay({ day: new Date(day), minutes });
  const other = choice.minutes === null ? otherOf({ at, ambiguity: clockAmbiguity }) : null;
  if (at > now || choice.day !== null) {
    return { at, isMoved: false, other, repeatRule: null };
  }
  return {
    at: clockOnDay({
      day: new Date(dayStartOf({ at: hasOwnDay ? day : now, dayOffset: 1 })),
      minutes,
    }),
    isMoved: true,
    other,
    repeatRule: null,
  };
};

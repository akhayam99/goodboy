import { dayStartOf } from '../calendar/dayStartOf';
import { dayMinutesOf } from './dayMinutesOf';
import type { NoteChoice } from './noteChoice';
import { DEFAULT_DUE_HOUR } from './parse/captureParseConstants';
import type { ClockAmbiguity, ParsedCapture } from './parse/captureParseTypes';

export type NoteDue = Readonly<{
  at: number;
  isMoved: boolean;
  other: number | null;
}>;

type Params = {
  readonly parsed: Pick<ParsedCapture, 'dueAt' | 'hasDay' | 'isDueMoved' | 'clockAmbiguity'>;
  readonly choice: NoteChoice;
  readonly now: number;
};

type AtParams = {
  readonly day: number;
  readonly minutes: number;
};

type OtherParams = {
  readonly at: number;
  readonly ambiguity: ClockAmbiguity | null;
};

const HOUR_MINUTES = 60;

const momentOf = ({ day, minutes }: AtParams): number => {
  const date = new Date(day);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, minutes).getTime();
};

const otherOf = ({ at, ambiguity }: OtherParams): number | null => {
  if (ambiguity === null) {
    return null;
  }
  const morning = dayMinutesOf({ at: ambiguity.morningAt });
  const evening = dayMinutesOf({ at: ambiguity.eveningAt });
  return dayMinutesOf({ at }) === morning ? evening : morning;
};

export const noteDueOf = ({ parsed, choice, now }: Params): NoteDue | null => {
  const { dueAt, hasDay, isDueMoved, clockAmbiguity } = parsed;
  if (choice.isOff || (dueAt === null && choice.day === null && choice.minutes === null)) {
    return null;
  }
  if (dueAt !== null && choice.day === null && choice.minutes === null) {
    return {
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
  const at = momentOf({ day, minutes });
  const other = choice.minutes === null ? otherOf({ at, ambiguity: clockAmbiguity }) : null;
  if (at > now || choice.day !== null) {
    return { at, isMoved: false, other };
  }
  return {
    at: momentOf({ day: dayStartOf({ at: hasOwnDay ? day : now, dayOffset: 1 }), minutes }),
    isMoved: true,
    other,
  };
};

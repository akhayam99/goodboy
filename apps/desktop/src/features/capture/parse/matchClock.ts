import { END_OF_DAY_HOUR } from './captureParseConstants';
import type { CaptureToken, Clock, DayPart, Matched } from './captureParseTypes';
import {
  CLOCK_LEADS,
  END_OF_DAY_PHRASES,
  END_OF_DAY_WORDS,
  HOUR_PERIODS,
  NOON_WORDS,
  NUMBER_WORDS,
  QUARTER_PHRASES,
  SPOKEN_HOURS,
} from './captureVocabulary';
import { isPhraseAt } from './isPhraseAt';

type Params = {
  readonly tokens: ReadonlyArray<CaptureToken>;
  readonly index: number;
};

type FaceParams = {
  readonly key: string;
};

type Face = {
  readonly hour: number;
  readonly minute: number | null;
  readonly isDotted: boolean;
  readonly isPadded: boolean;
  readonly half: 'am' | 'pm' | null;
};

type HalfParams = {
  readonly part: DayPart;
  readonly hour: number;
};

export type ClockMatch = Matched<Clock> & {
  readonly isSure: boolean;
  readonly isWeak: boolean;
};

const FACE = /^(\d{1,2})(?:([:.])(\d{2}))?(am|pm)?$/;
const MAX_HOUR = 23;
const MAX_MINUTE = 59;
const NOON_HOUR = 12;
const FIRST_MORNING_HOUR = 8;
const FIRST_NIGHT_HOUR = 6;
const NOT_HOURS: ReadonlySet<string> = new Set(['a', 'an']);
const END_OF_DAY_LEADS: ReadonlySet<string> = new Set(['by', 'before', 'entro', 'per', 'a']);
const WEAK_LEADS: ReadonlySet<string> = new Set(['by']);

const faceOf = ({ key }: FaceParams): Face | null => {
  const found = FACE.exec(key);
  if (found !== null) {
    const [, hour = '', mark, minute, half] = found;
    return {
      hour: Number(hour),
      minute: minute === undefined ? null : Number(minute),
      isDotted: mark === '.',
      isPadded: hour.length === 2,
      half: half === 'am' || half === 'pm' ? half : null,
    };
  }
  const word = NUMBER_WORDS.get(key) ?? SPOKEN_HOURS.get(key);
  if (word === undefined || word > NOON_HOUR || NOT_HOURS.has(key)) {
    return null;
  }
  return { hour: word, minute: null, isDotted: false, isPadded: false, half: null };
};

const leadLengthOf = ({ tokens, index }: Params): number => {
  const key = tokens[index]?.key ?? '';
  if (CLOCK_LEADS.has(key)) {
    return 1;
  }
  return key === 'entro' && tokens[index + 1]?.key === 'le' ? 2 : 0;
};

const fixedClockOf = ({ tokens, index }: Params): ClockMatch | null => {
  const key = tokens[index]?.key ?? '';
  const endOfDay: Clock = { hour: END_OF_DAY_HOUR, minute: 0, isAmbiguous: false };
  const noon: Clock = { hour: NOON_HOUR, minute: 0, isAmbiguous: false };
  const sure = { isSure: true, isWeak: false };
  const lead = END_OF_DAY_LEADS.has(key) ? 1 : 0;
  if (END_OF_DAY_WORDS.has(tokens[index + lead]?.key ?? '')) {
    return { ...sure, length: lead + 1, value: endOfDay };
  }
  const phrase = END_OF_DAY_PHRASES.find((words) =>
    isPhraseAt({ tokens, index: index + lead, words }),
  );
  if (phrase !== undefined) {
    return { ...sure, length: lead + phrase.length, value: endOfDay };
  }
  if (NOON_WORDS.has(key)) {
    return { ...sure, length: 1, value: noon };
  }
  const isNoonLead = key === 'a' || key === 'at' || key === 'by';
  return isNoonLead && NOON_WORDS.has(tokens[index + 1]?.key ?? '')
    ? { ...sure, length: 2, value: noon }
    : null;
};

const halfOfPart = ({ part, hour }: HalfParams): 'am' | 'pm' => {
  if (part === 'evening' && hour < FIRST_NIGHT_HOUR) {
    return hour === 0 ? 'am' : 'pm';
  }
  return part === 'morning' ? 'am' : 'pm';
};

export const matchClock = ({ tokens, index }: Params): ClockMatch | null => {
  const fixed = fixedClockOf({ tokens, index });
  if (fixed !== null) {
    return fixed;
  }
  const leadLength = leadLengthOf({ tokens, index });
  const faceAt = index + leadLength;
  const faceKey = tokens[faceAt]?.key ?? '';
  const face = faceOf({ key: faceKey });
  if (face === null) {
    return null;
  }
  const hasLead = leadLength > 0 || SPOKEN_HOURS.has(faceKey);
  let length = leadLength + 1;
  let { half, minute } = face;
  const isOpen = (): boolean => tokens[index + length - 1]?.hasStop !== true;
  const after = tokens[index + length]?.key;
  if (half === null && isOpen() && (after === 'am' || after === 'pm')) {
    half = after;
    length += 1;
  }
  const quarter =
    minute === null && half === null && isOpen()
      ? QUARTER_PHRASES.find(({ words }) => isPhraseAt({ tokens, index: index + length, words }))
      : undefined;
  if (quarter !== undefined) {
    minute = quarter.minute;
    length += quarter.words.length;
  }
  const period =
    half === null && isOpen()
      ? HOUR_PERIODS.find(({ words }) => isPhraseAt({ tokens, index: index + length, words }))
      : undefined;
  if (period !== undefined && face.hour <= NOON_HOUR) {
    half = halfOfPart({ part: period.part, hour: face.hour });
    length += period.words.length;
  }
  if (!hasLead && minute === null && half === null) {
    return null;
  }
  if ((minute ?? 0) > MAX_MINUTE || face.hour > (half === null ? MAX_HOUR : NOON_HOUR)) {
    return null;
  }
  if (half !== null && face.hour === 0) {
    return null;
  }
  const isBare = minute === null && half === null;
  const isEarly = face.hour >= 1 && face.hour < FIRST_MORNING_HOUR;
  return {
    length,
    value: {
      hour: half === null ? face.hour : (face.hour % NOON_HOUR) + (half === 'pm' ? NOON_HOUR : 0),
      minute: minute ?? 0,
      isAmbiguous:
        half === null &&
        !face.isPadded &&
        (isEarly || (isBare && face.hour >= 1 && face.hour < NOON_HOUR)),
    },
    isSure: !isBare && (hasLead || half !== null || !face.isDotted),
    isWeak:
      WEAK_LEADS.has(tokens[index]?.key ?? '') || (!hasLead && half === null && face.isDotted),
  };
};

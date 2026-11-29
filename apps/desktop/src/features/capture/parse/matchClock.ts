import { END_OF_DAY_HOUR } from './captureParseConstants';
import type { CaptureToken, Clock, Matched } from './captureParseTypes';
import {
  CLOCK_LEADS,
  END_OF_DAY_PHRASES,
  END_OF_DAY_WORDS,
  HALF_WORDS,
  NOON_WORDS,
  NUMBER_WORDS,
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
  readonly meridiem: 'am' | 'pm' | null;
};

type ClockParams = {
  readonly face: Face;
  readonly isHalf: boolean;
};

const FACE = /^(\d{1,2})(?:[:.](\d{2}))?(am|pm)?$/;
const MAX_HOUR = 23;
const MAX_MINUTE = 59;
const NOON_HOUR = 12;
const HALF_HOUR_MINUTE = 30;
const UNAMBIGUOUS_FILLERS: ReadonlySet<string> = new Set(['a', 'an']);

const faceOf = ({ key }: FaceParams): Face | null => {
  const found = FACE.exec(key);
  if (found !== null) {
    const meridiem = found[3] === 'am' || found[3] === 'pm' ? found[3] : null;
    return {
      hour: Number(found[1]),
      minute: found[2] === undefined ? null : Number(found[2]),
      meridiem,
    };
  }
  const word = NUMBER_WORDS.get(key);
  if (word === undefined || word > NOON_HOUR || UNAMBIGUOUS_FILLERS.has(key)) {
    return null;
  }
  return { hour: word, minute: null, meridiem: null };
};

const clockFromFace = ({ face, isHalf }: ClockParams): Clock | null => {
  const minute = isHalf ? HALF_HOUR_MINUTE : (face.minute ?? 0);
  if (minute > MAX_MINUTE) {
    return null;
  }
  const hasMinutes = isHalf || face.minute !== null;
  if (face.meridiem !== null) {
    if (face.hour < 1 || face.hour > NOON_HOUR) {
      return null;
    }
    const base = face.hour % NOON_HOUR;
    return { hour: face.meridiem === 'pm' ? base + NOON_HOUR : base, minute, isAmbiguous: false };
  }
  if (face.hour > MAX_HOUR) {
    return null;
  }
  return {
    hour: face.hour,
    minute,
    isAmbiguous: !hasMinutes && face.hour >= 1 && face.hour < NOON_HOUR,
  };
};

const leadLengthOf = ({ tokens, index }: Params): number => {
  const key = tokens[index]?.key ?? '';
  if (CLOCK_LEADS.has(key)) {
    return 1;
  }
  if (key === 'entro' && tokens[index + 1]?.key === 'le') {
    return 2;
  }
  return 0;
};

const fixedClockOf = ({ tokens, index }: Params): Matched<Clock> | null => {
  const key = tokens[index]?.key ?? '';
  const endOfDay: Clock = { hour: END_OF_DAY_HOUR, minute: 0, isAmbiguous: false };
  if (END_OF_DAY_WORDS.has(key)) {
    return { length: 1, value: endOfDay };
  }
  for (const words of END_OF_DAY_PHRASES) {
    if (isPhraseAt({ tokens, index, words })) {
      return { length: words.length, value: endOfDay };
    }
  }
  const noon: Clock = { hour: NOON_HOUR, minute: 0, isAmbiguous: false };
  if (NOON_WORDS.has(key)) {
    return { length: 1, value: noon };
  }
  const isNoonLead = key === 'a' || key === 'at';
  if (isNoonLead && NOON_WORDS.has(tokens[index + 1]?.key ?? '')) {
    return { length: 2, value: noon };
  }
  return null;
};

const spokenHourOf = ({ tokens, index }: Params): Matched<Clock> | null => {
  const hour = SPOKEN_HOURS.get(tokens[index]?.key ?? '');
  if (hour === undefined) {
    return null;
  }
  const isHalf = tokens[index + 1]?.key === 'e' && HALF_WORDS.has(tokens[index + 2]?.key ?? '');
  const face: Face = { hour, minute: null, meridiem: null };
  const clock = clockFromFace({ face, isHalf });
  return clock === null ? null : { length: isHalf ? 3 : 1, value: clock };
};

export const matchClock = ({ tokens, index }: Params): Matched<Clock> | null => {
  const fixed = fixedClockOf({ tokens, index });
  if (fixed !== null) {
    return fixed;
  }
  const spoken = spokenHourOf({ tokens, index });
  if (spoken !== null) {
    return spoken;
  }
  const leadLength = leadLengthOf({ tokens, index });
  const found = faceOf({ key: tokens[index + leadLength]?.key ?? '' });
  if (found === null) {
    return null;
  }
  let length = leadLength + 1;
  let meridiem = found.meridiem;
  const after = tokens[index + length]?.key;
  if (meridiem === null && (after === 'am' || after === 'pm')) {
    meridiem = after;
    length += 1;
  }
  const hasLead = leadLength > 0;
  const hasFaceMinutes = found.minute !== null;
  if (!hasLead && !hasFaceMinutes && meridiem === null) {
    return null;
  }
  const isHalf =
    found.minute === null &&
    meridiem === null &&
    tokens[index + length]?.key === 'e' &&
    HALF_WORDS.has(tokens[index + length + 1]?.key ?? '');
  const clock = clockFromFace({ face: { ...found, meridiem }, isHalf });
  if (clock === null) {
    return null;
  }
  return { length: isHalf ? length + 2 : length, value: clock };
};

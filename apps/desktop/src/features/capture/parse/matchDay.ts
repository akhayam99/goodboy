import type { CaptureToken, DayMatch, Matched } from './captureParseTypes';
import {
  DAY_PART_WORDS,
  DAY_PHRASES,
  DAY_PREFIXES,
  DAY_WORDS,
  NEXT_SUFFIXES,
  NEXT_WORDS,
  WEEKDAY_PREFIXES,
  WEEKDAY_SHORT_WORDS,
  WEEKDAY_WORDS,
} from './captureVocabulary';
import { isPhraseAt } from './isPhraseAt';
import { matchDate } from './matchDate';

type Params = {
  readonly tokens: ReadonlyArray<CaptureToken>;
  readonly index: number;
};

const MAX_PREFIXES = 2;

const weekdayOf = ({ tokens, index }: Params): Matched<DayMatch> | null => {
  let cursor = index;
  let isNext = false;
  while (cursor - index < MAX_PREFIXES && WEEKDAY_PREFIXES.has(tokens[cursor]?.key ?? '')) {
    isNext = isNext || NEXT_WORDS.has(tokens[cursor]?.key ?? '');
    cursor += 1;
  }
  const weekday = WEEKDAY_WORDS.get(tokens[cursor]?.key ?? '');
  if (weekday === undefined) {
    return null;
  }
  cursor += 1;
  const hasSuffix = NEXT_SUFFIXES.has(tokens[cursor]?.key ?? '');
  const length = cursor - index + (hasSuffix ? 1 : 0);
  return { length, value: { kind: 'weekday', weekday, isNext: isNext || hasSuffix, part: null } };
};

const namedDateOf = ({ tokens, index }: Params): Matched<DayMatch> | null => {
  const key = tokens[index]?.key ?? '';
  if (!WEEKDAY_WORDS.has(key) && !WEEKDAY_SHORT_WORDS.has(key)) {
    return null;
  }
  const date = matchDate({ tokens, index: index + 1 });
  return date === null ? null : { ...date, length: date.length + 1 };
};

const dayWordOf = ({ tokens, index }: Params): Matched<DayMatch> | null => {
  const hasPrefix = DAY_PREFIXES.has(tokens[index]?.key ?? '');
  const word = DAY_WORDS.get(tokens[index + (hasPrefix ? 1 : 0)]?.key ?? '');
  if (word !== undefined) {
    return { length: hasPrefix ? 2 : 1, value: word };
  }
  const phrase = DAY_PHRASES.find(({ words }) => isPhraseAt({ tokens, index, words }));
  return phrase === undefined ? null : { length: phrase.words.length, value: phrase.day };
};

export const matchDay = ({ tokens, index }: Params): Matched<DayMatch> | null => {
  const found =
    dayWordOf({ tokens, index }) ??
    namedDateOf({ tokens, index }) ??
    weekdayOf({ tokens, index }) ??
    matchDate({ tokens, index });
  if (found === null || found.value.part !== null) {
    return found;
  }
  const isCut = tokens[index + found.length - 1]?.hasStop === true;
  const part = isCut ? undefined : DAY_PART_WORDS.get(tokens[index + found.length]?.key ?? '');
  return part === undefined ? found : { length: found.length + 1, value: { ...found.value, part } };
};

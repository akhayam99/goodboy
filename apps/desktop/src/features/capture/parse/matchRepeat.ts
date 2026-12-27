import type { CaptureToken, Matched, RepeatMention } from './captureParseTypes';
import {
  DAY_PART_WORDS,
  EVERY_WORDS,
  HAPPENED_AFTER_TODAY,
  NOT_REPEATED_AFTER,
  NUMBER_WORDS,
  WEEKDAY_PLURALS,
  WEEKDAY_WORDS,
} from './captureVocabulary';
import { isMeantAt } from './isMeantAt';
import { matchDate } from './matchDate';
import { REPEAT_PHRASES, type RepeatPhrase } from './repeatPhrases';

type Params = {
  readonly tokens: ReadonlyArray<CaptureToken>;
  readonly index: number;
};

type PhraseParams = Params & {
  readonly phrase: RepeatPhrase & { readonly slots: ReadonlyArray<string> };
};

type WordParams = {
  readonly key: string;
};

type SlotParams = WordParams & {
  readonly word: string;
};

const ORDINAL = /^(\d{1,2})(?:st|nd|rd|th|°|º)?$/;
const LAST_DATE = 31;
const MOST_WEEKS = 52;
const FIRST_WORDS: ReadonlySet<string> = new Set(['first', 'primo']);

const dateOf = ({ key }: WordParams): number | null => {
  if (FIRST_WORDS.has(key)) {
    return 1;
  }
  const date = Number(ORDINAL.exec(key)?.[1] ?? 0);
  return date >= 1 && date <= LAST_DATE ? date : null;
};

const weekCountOf = ({ key }: WordParams): number | null => {
  const count = NUMBER_WORDS.get(key) ?? (/^\d{1,2}$/.test(key) ? Number(key) : 0);
  return count >= 1 && count <= MOST_WEEKS ? count : null;
};

const repeatSlotOf = ({ word, key }: SlotParams): Partial<RepeatMention> | null => {
  switch (word) {
    case 'EVERY':
      return EVERY_WORDS.has(key) ? {} : null;
    case 'DATE': {
      const date = dateOf({ key });
      return date === null ? null : { date };
    }
    case 'COUNT': {
      const every = weekCountOf({ key });
      return every === null ? null : { every };
    }
    case 'WEEKDAY': {
      const weekday = WEEKDAY_WORDS.get(key) ?? WEEKDAY_PLURALS.get(key);
      return weekday === undefined ? null : { weekday };
    }
    case 'PART': {
      const part = DAY_PART_WORDS.get(key);
      return part === undefined ? null : { part };
    }
    default:
      return key === word ? {} : null;
  }
};

const PHRASES = REPEAT_PHRASES.map((phrase) => ({ ...phrase, slots: phrase.words.split(' ') }));

const FIRST_SLOTS: ReadonlyArray<string> = [
  ...new Set(PHRASES.flatMap(({ slots }) => slots.slice(0, 1))),
];

const canBegin = ({ key }: WordParams): boolean =>
  FIRST_SLOTS.some((word) => repeatSlotOf({ word, key }) !== null);

const readPhrase = ({ tokens, index, phrase }: PhraseParams): Matched<RepeatMention> | null => {
  const words = phrase.slots;
  let value = phrase.mention;
  for (const [offset, word] of words.entries()) {
    const token = tokens[index + offset];
    const slot = token === undefined ? null : repeatSlotOf({ word, key: token.key });
    const isCut = token?.hasStop === true && offset < words.length - 1;
    if (slot === null || isCut) {
      return null;
    }
    value = { ...value, ...slot };
  }
  return { length: words.length, value };
};

export const matchRepeat = ({ tokens, index }: Params): Matched<RepeatMention> | null => {
  const first = tokens[index];
  if (first === undefined || !canBegin({ key: first.key })) {
    return null;
  }
  const before = tokens[index - 1];
  if (before !== undefined && !before.hasStop && NOT_REPEATED_AFTER.has(before.key)) {
    return null;
  }
  for (const phrase of PHRASES) {
    const found = readPhrase({ tokens, index, phrase });
    if (found === null) {
      continue;
    }
    const end = index + found.length;
    const span = { start: index, length: found.length };
    const isAdjective =
      phrase.isTrailing === true && (index === 0 || !isMeantAt({ tokens, span, beside: [] }));
    const isTold =
      tokens[end - 1]?.hasStop !== true && HAPPENED_AFTER_TODAY.has(tokens[end]?.key ?? '');
    return isAdjective || isTold ? null : found;
  }
  if (!EVERY_WORDS.has(first.key)) {
    return null;
  }
  const date = matchDate({ tokens, index: index + 1 });
  if (date === null || date.value.kind !== 'date') {
    return null;
  }
  return {
    length: date.length + 1,
    value: { kind: 'year', month: date.value.month + 1, date: date.value.dayOfMonth },
  };
};

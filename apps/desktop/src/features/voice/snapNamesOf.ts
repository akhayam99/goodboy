import { isSentenceStart } from './isSentenceStart';
import { isSafeSwap } from './words/isSafeSwap';
import { soundKeysOf } from './words/soundKeysOf';

type Params = {
  readonly text: string;
  readonly names: ReadonlyArray<string>;
  readonly words?: ReadonlyMap<string, string>;
};

type Key = {
  readonly value: string;
};

type Pair = {
  readonly left: string;
  readonly right: string;
};

type Match = {
  readonly name: string;
  readonly lead: string;
  readonly start: number;
  readonly length: number;
  readonly distance: number;
};

type CandidatesParams = {
  readonly tokens: ReadonlyArray<string>;
  readonly names: ReadonlyArray<Key>;
};

type WordsParams = Pick<CandidatesParams, 'tokens'> & {
  readonly words: ReadonlyMap<string, string>;
};

const MAX_WINDOW = 5;
const MAX_WORD_WINDOW = 3;
const MID_NAME_LETTERS = 8;
const LONG_NAME_LETTERS = 10;
const MIN_FUZZY_LETTERS = 5;
const NON_LETTERS = /[^\p{L}\p{N}]/gu;
const TRAILING_MARKS = /[^\p{L}\p{N}]+$/u;
const WORD_LEAD = /^(?:.*['\u2019]|[^\p{L}\p{N}]+)/u;
const JOINABLE = /^[\p{L}\p{M}_-]+$/u;

const snapKeyOf = ({ value }: Key): string => value.toLowerCase().replace(NON_LETTERS, '');

const snapLimitOf = ({ value }: Key): number => {
  const letters = snapKeyOf({ value }).length;
  if (letters >= LONG_NAME_LETTERS) {
    return 3;
  }
  return letters >= MID_NAME_LETTERS ? 2 : 1;
};

const distanceOf = ({ left, right }: Pair): number => {
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let row = 1; row <= left.length; row += 1) {
    const current = [row];
    for (let column = 1; column <= right.length; column += 1) {
      const cost = left[row - 1] === right[column - 1] ? 0 : 1;
      current.push(
        Math.min(
          (previous[column] ?? 0) + 1,
          (current[column - 1] ?? 0) + 1,
          (previous[column - 1] ?? 0) + cost,
        ),
      );
    }
    previous = current;
  }
  return previous[right.length] ?? 0;
};

const nameMatchesOf = ({ tokens, names }: CandidatesParams): ReadonlyArray<Match> => {
  const found: Match[] = [];
  for (let start = 0; start < tokens.length && names.length > 0; start += 1) {
    for (let length = 1; length <= MAX_WINDOW && start + length <= tokens.length; length += 1) {
      const heard = snapKeyOf({ value: tokens.slice(start, start + length).join('') });
      for (const name of names) {
        const target = snapKeyOf(name);
        const limit = target.length >= MIN_FUZZY_LETTERS ? snapLimitOf(name) : 0;
        const distance =
          heard.length === 0 ? limit + 1 : distanceOf({ left: heard, right: target });
        if (distance <= limit) {
          found.push({ name: name.value, lead: '', start, length, distance });
        }
      }
    }
  }
  return found;
};

const wordMatchesOf = ({ tokens, words }: WordsParams): ReadonlyArray<Match> => {
  const found: Match[] = [];
  for (let start = 0; start < tokens.length && words.size > 0; start += 1) {
    const lead = WORD_LEAD.exec(tokens[start] ?? '')?.[0] ?? '';
    const isAtSentenceStart = isSentenceStart({ before: tokens[start - 1] ?? '' });
    for (
      let length = 1;
      length <= MAX_WORD_WINDOW && start + length <= tokens.length;
      length += 1
    ) {
      const parts = tokens.slice(start, start + length);
      parts[0] = (parts[0] ?? '').slice(lead.length);
      parts.push((parts.pop() ?? '').replace(TRAILING_MARKS, ''));
      if (!parts.every((part) => JOINABLE.test(part))) {
        continue;
      }
      const name = soundKeysOf({ text: parts.join('') })
        .map((key) => words.get(key))
        .find((word) => word !== undefined);
      if (name !== undefined && isSafeSwap({ parts, word: name, isAtSentenceStart })) {
        found.push({ name, lead, start, length, distance: 0 });
      }
    }
  }
  return found;
};

export const snapNamesOf = ({ text, names, words = new Map() }: Params): string => {
  const keys = names
    .filter((name) => snapKeyOf({ value: name }).length > 0)
    .map((value) => ({ value }));
  const tokens = text.split(/\s+/).filter((token) => token.length > 0);
  const taken = new Map<number, Match>();
  const covered = new Set<number>();
  const matches = [
    ...nameMatchesOf({ tokens, names: keys }),
    ...wordMatchesOf({ tokens, words }),
  ].sort((left, right) => {
    if (left.distance !== right.distance) {
      return left.distance - right.distance;
    }
    if (left.length !== right.length) {
      return right.length - left.length;
    }
    return left.start - right.start;
  });
  for (const match of matches) {
    const span = Array.from({ length: match.length }, (_, offset) => match.start + offset);
    if (span.every((position) => !covered.has(position))) {
      span.forEach((position) => covered.add(position));
      taken.set(match.start, match);
    }
  }
  const out: string[] = [];
  let index = 0;
  while (index < tokens.length) {
    const match = taken.get(index);
    if (match === undefined) {
      out.push(tokens[index] ?? '');
      index += 1;
      continue;
    }
    const last = tokens[index + match.length - 1] ?? '';
    const trailing = TRAILING_MARKS.exec(last)?.[0] ?? '';
    out.push(`${match.lead}${match.name}${trailing}`);
    index += match.length;
  }
  return out.join(' ');
};

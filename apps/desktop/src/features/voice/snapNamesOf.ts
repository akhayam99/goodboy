type Params = {
  readonly text: string;
  readonly names: ReadonlyArray<string>;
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
  readonly start: number;
  readonly length: number;
  readonly distance: number;
};

type CandidatesParams = {
  readonly tokens: ReadonlyArray<string>;
  readonly names: ReadonlyArray<Key>;
};

const MAX_WINDOW = 5;
const MID_NAME_LETTERS = 8;
const LONG_NAME_LETTERS = 10;
const MIN_FUZZY_LETTERS = 5;
const NON_LETTERS = /[^\p{L}\p{N}]/gu;
const TRAILING_MARKS = /[^\p{L}\p{N}]+$/u;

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

const snapCandidatesOf = ({ tokens, names }: CandidatesParams): ReadonlyArray<Match> => {
  const found: Match[] = [];
  for (let start = 0; start < tokens.length; start += 1) {
    for (let length = 1; length <= MAX_WINDOW && start + length <= tokens.length; length += 1) {
      const heard = snapKeyOf({ value: tokens.slice(start, start + length).join('') });
      for (const name of names) {
        const target = snapKeyOf(name);
        const limit = target.length >= MIN_FUZZY_LETTERS ? snapLimitOf(name) : 0;
        const distance =
          heard.length === 0 ? limit + 1 : distanceOf({ left: heard, right: target });
        if (distance <= limit) {
          found.push({ name: name.value, start, length, distance });
        }
      }
    }
  }
  return found.sort((left, right) => {
    if (left.distance !== right.distance) {
      return left.distance - right.distance;
    }
    if (left.length !== right.length) {
      return right.length - left.length;
    }
    return left.start - right.start;
  });
};

export const snapNamesOf = ({ text, names }: Params): string => {
  const keys = names
    .filter((name) => snapKeyOf({ value: name }).length > 0)
    .map((value) => ({ value }));
  const tokens = text.split(/\s+/).filter((token) => token.length > 0);
  const taken = new Map<number, Match>();
  const covered = new Set<number>();
  for (const match of snapCandidatesOf({ tokens, names: keys })) {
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
    out.push(`${match.name}${trailing}`);
    index += match.length;
  }
  return out.join(' ');
};

import { hasInnerCapital } from './hasInnerCapital';
import type { TextWord } from './textWordsOf';

type Params = {
  readonly from: ReadonlyArray<TextWord>;
  readonly to: ReadonlyArray<TextWord>;
};

type PairParams = {
  readonly from: TextWord | undefined;
  readonly to: TextWord | undefined;
};

export type WordChange = {
  readonly fromStart: number;
  readonly fromEnd: number;
  readonly toStart: number;
  readonly toEnd: number;
};

const MAX_COMPARED = 250_000;

const isKept = ({ from, to }: PairParams): boolean => {
  if (from === undefined || to === undefined) {
    return false;
  }
  if (from.text === to.text) {
    return true;
  }
  return !hasInnerCapital({ word: to.text }) && from.text.toLowerCase() === to.text.toLowerCase();
};

const keptAfterOf = ({ from, to }: Params): ReadonlyArray<ReadonlyArray<number>> => {
  let below = Array.from({ length: to.length + 1 }, () => 0);
  const rows = [below];
  for (const word of [...from].reverse()) {
    const row = Array.from({ length: to.length + 1 }, () => 0);
    for (let column = to.length - 1; column >= 0; column -= 1) {
      row[column] = isKept({ from: word, to: to[column] })
        ? (below[column + 1] ?? 0) + 1
        : Math.max(below[column] ?? 0, row[column + 1] ?? 0);
    }
    rows.push(row);
    below = row;
  }
  return rows.reverse();
};

const changesIn = ({ from, to }: Params): ReadonlyArray<WordChange> => {
  const kept = keptAfterOf({ from, to });
  const changes: WordChange[] = [];
  let row = 0;
  let column = 0;
  let fromStart = 0;
  let toStart = 0;
  const close = (): void => {
    if (row > fromStart || column > toStart) {
      changes.push({ fromStart, fromEnd: row, toStart, toEnd: column });
    }
  };
  while (row < from.length || column < to.length) {
    if (isKept({ from: from[row], to: to[column] })) {
      close();
      row += 1;
      column += 1;
      fromStart = row;
      toStart = column;
      continue;
    }
    const isDown =
      column >= to.length ||
      (row < from.length && (kept[row + 1]?.[column] ?? 0) >= (kept[row]?.[column + 1] ?? 0));
    row += isDown ? 1 : 0;
    column += isDown ? 0 : 1;
  }
  close();
  return changes;
};

export const wordChangesOf = ({ from, to }: Params): ReadonlyArray<WordChange> | null => {
  const shortest = Math.min(from.length, to.length);
  let head = 0;
  while (head < shortest && isKept({ from: from[head], to: to[head] })) {
    head += 1;
  }
  let tail = 0;
  while (
    tail < shortest - head &&
    isKept({ from: from[from.length - 1 - tail], to: to[to.length - 1 - tail] })
  ) {
    tail += 1;
  }
  const middle = {
    from: from.slice(head, from.length - tail),
    to: to.slice(head, to.length - tail),
  };
  if (middle.from.length * middle.to.length > MAX_COMPARED) {
    return null;
  }
  return changesIn(middle).map((change) => ({
    fromStart: change.fromStart + head,
    fromEnd: change.fromEnd + head,
    toStart: change.toStart + head,
    toEnd: change.toEnd + head,
  }));
};

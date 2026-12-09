export type TimeSpan = {
  readonly start: number;
  readonly end: number;
};

type Params = {
  readonly busy: ReadonlyArray<TimeSpan>;
  readonly from: number;
  readonly to: number;
  readonly minMs: number;
};

export const freeGapsOf = ({ busy, from, to, minMs }: Params): ReadonlyArray<TimeSpan> => {
  const ordered = [...busy].sort((first, second) => first.start - second.start);
  const gaps: Array<TimeSpan> = [];
  let cursor = from;
  for (const span of ordered) {
    if (span.start - cursor >= minMs) {
      gaps.push({ start: cursor, end: Math.min(span.start, to) });
    }
    cursor = Math.max(cursor, span.end);
    if (cursor >= to) {
      break;
    }
  }
  if (to - cursor >= minMs) {
    gaps.push({ start: cursor, end: to });
  }
  return gaps;
};

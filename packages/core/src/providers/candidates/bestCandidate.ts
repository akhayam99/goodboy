import { LIMITS_WARNING_FRACTION } from '../limits/constants';
import type { Candidate, CandidateList, CandidateRoom } from './types';

const NEAR_LIMIT_PERCENT = LIMITS_WARNING_FRACTION * 100;

type SkipParams = {
  readonly room: CandidateRoom | null;
};

const isNearLimit = ({ room }: SkipParams): boolean =>
  room !== null && !room.isEstimated && room.usedPercent >= NEAR_LIMIT_PERCENT;

type KeyParams = {
  readonly row: Candidate;
};

const sortKey = ({ row }: KeyParams): ReadonlyArray<number> => [
  isNearLimit({ room: row.room }) ? 1 : 0,
  row.order,
];

type RungParams = {
  readonly valid: ReadonlyArray<Candidate>;
};

const atAskedRung = ({ valid }: RungParams): ReadonlyArray<Candidate> => {
  const asked = valid.filter((row) => !row.isLighter);
  return asked.length > 0 ? asked : valid;
};

type CompareParams = {
  readonly left: ReadonlyArray<number>;
  readonly right: ReadonlyArray<number>;
};

const compareKeys = ({ left, right }: CompareParams): number => {
  for (const [index, value] of left.entries()) {
    const other = right[index] ?? 0;
    if (value !== other) {
      return value - other;
    }
  }
  return 0;
};

type Params = {
  readonly list: CandidateList;
};

export const bestCandidate = ({ list }: Params): Candidate | null => {
  const valid = list.rows.filter((row) => row.cause === null);
  if (list.isPinned) {
    return valid[0] ?? null;
  }
  const ranked = atAskedRung({ valid })
    .map((row) => ({ row, key: sortKey({ row }) }))
    .sort((left, right) => compareKeys({ left: left.key, right: right.key }));
  return ranked[0]?.row ?? null;
};

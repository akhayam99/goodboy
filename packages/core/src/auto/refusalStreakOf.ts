import { isRecord } from '@goodboy/types/helpers';
import { AUTO_TREE_LIMITS } from './limits';
import { isAutoNoteCode } from './refusals';
import { isRefusalPayload, storedUserOriginOf, type RefusalPayload } from './outboxPayload';

export type StreakRow = Readonly<{
  kind: string;
  generation: number;
  payload: unknown;
}>;

type Params = {
  readonly rows: ReadonlyArray<StreakRow>;
  readonly generation: number;
};

export type RefusalStreak = Readonly<{
  refusals: ReadonlyArray<RefusalPayload>;
  turnCount: number;
  isBroken: boolean;
}>;

type ResetParams = {
  readonly row: StreakRow;
};

type RepeatParams = {
  readonly payload: unknown;
};

const isRepeatResults = ({ payload }: RepeatParams): boolean =>
  isRecord(payload) && payload['isRepeat'] === true;

const isResetRow = ({ row }: ResetParams): boolean => {
  if (row.kind === 'results') {
    return !isRepeatResults({ payload: row.payload });
  }
  if (isRefusalPayload(row.payload)) {
    return row.payload.isAcknowledged === true;
  }
  if (row.kind !== 'user') {
    return false;
  }
  const origin = storedUserOriginOf({ value: row.payload });
  return origin === null || origin === 'operator' || origin === 'system';
};

export const refusalStreakOf = ({ rows, generation }: Params): RefusalStreak => {
  const current = rows.filter((row) => row.generation === generation);
  const lastReset = current.reduce(
    (latest, row, index) => (isResetRow({ row }) ? index : latest),
    -1,
  );
  const refusals = current
    .slice(lastReset + 1)
    .map((row) => row.payload)
    .filter(isRefusalPayload)
    .filter((payload) => !isAutoNoteCode({ code: payload.code }) && payload.isPartial !== true);
  const turnCount = new Set(refusals.map((payload) => payload.runId)).size;
  return { refusals, turnCount, isBroken: turnCount >= AUTO_TREE_LIMITS.refusalsPerUserMessage };
};

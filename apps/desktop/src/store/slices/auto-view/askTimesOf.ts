import { storedUserOriginOf } from '@goodboy/core/auto';
import type { AutoOutboxRow, AutoTree } from '@goodboy/db';
import { noteTextOf } from './noteTextOf';

type Params = {
  readonly tree: AutoTree;
  readonly rows: ReadonlyArray<AutoOutboxRow>;
};

type RowParams = {
  readonly tree: AutoTree;
  readonly row: AutoOutboxRow;
};

const isSaidByUser = ({ row }: Pick<RowParams, 'row'>): boolean =>
  row.kind === 'user' &&
  (noteTextOf({ payload: row.payload }) !== null ||
    storedUserOriginOf({ value: row.payload }) === 'answers');

const isAskOf = ({ tree, row }: RowParams): boolean => {
  if (!isSaidByUser({ row })) {
    return false;
  }
  if (row.state === 'accepted') {
    return true;
  }
  return row.state === 'pending' && row.generation === tree.generation;
};

export const askTimesOf = ({ tree, rows }: Params): ReadonlyArray<number> =>
  rows
    .filter((row) => isAskOf({ tree, row }))
    .map((row) => row.createdAt)
    .sort((first, second) => first - second);

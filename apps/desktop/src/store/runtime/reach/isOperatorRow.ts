import { markedOwnTextOf, storedUserOriginOf } from '@goodboy/core/auto';
import type { AutoOutboxRow } from '@goodboy/db';

type Params = {
  readonly row: AutoOutboxRow;
};

export const isOperatorRow = ({ row }: Params): boolean => {
  const origin = storedUserOriginOf({ value: row.payload });
  return (
    row.kind === 'user' &&
    (origin === null || origin === 'operator' || markedOwnTextOf({ value: row.payload }) !== null)
  );
};

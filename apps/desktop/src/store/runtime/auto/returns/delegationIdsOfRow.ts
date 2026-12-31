import { isResultsPayload, storedResultOf } from '@goodboy/core/auto';
import type { AutoOutboxRow } from '@goodboy/db';
import { returnOfRow } from './returnOfRow';

type Params = {
  readonly row: Pick<AutoOutboxRow, 'payload'>;
};

export const delegationIdsOfRow = ({ row }: Params): ReadonlyArray<string> => {
  const returnOf = returnOfRow({ row });
  if (returnOf !== null) {
    return [returnOf];
  }
  return isResultsPayload(row.payload)
    ? row.payload.results.flatMap((value) => storedResultOf({ value })?.delegationId ?? [])
    : [];
};

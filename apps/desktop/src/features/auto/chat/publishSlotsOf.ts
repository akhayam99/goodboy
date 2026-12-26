import type { PublishRow } from './publishRowsOf';

type Params = {
  readonly rows: ReadonlyArray<PublishRow>;
  readonly shownIds: ReadonlySet<string>;
};

export type PublishSlots = Readonly<{
  byDelegation: ReadonlyMap<string, PublishRow>;
  rest: ReadonlyArray<PublishRow>;
}>;

type OwnParams = Params & {
  readonly row: PublishRow;
};

const isOwnRow = ({ row, rows, shownIds }: OwnParams): boolean => {
  if (!shownIds.has(row.delegationId)) {
    return false;
  }
  const { state } = row.line;
  const asked = rows.filter((other) => other.line.state === state && other.isForce === row.isForce);
  return state !== 'awaiting_confirm' || asked.length === 1;
};

export const publishSlotsOf = ({ rows, shownIds }: Params): PublishSlots => ({
  byDelegation: new Map(
    rows.filter((row) => isOwnRow({ row, rows, shownIds })).map((row) => [row.delegationId, row]),
  ),
  rest: rows.filter((row) => !isOwnRow({ row, rows, shownIds })),
});

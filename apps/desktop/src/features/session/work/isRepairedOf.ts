import type { RunGraphRow } from '../../auto/graph/runGraphTypes';

type Params = {
  readonly row: RunGraphRow;
  readonly rows: ReadonlyArray<RunGraphRow>;
  readonly correctedMs: ReadonlyArray<number>;
  readonly isClosedAsDone: boolean;
};

export const isRepairedOf = ({ row, rows, correctedMs, isClosedAsDone }: Params): boolean => {
  if (row.replacedByKey !== null) {
    return true;
  }
  const wentWrongAt = row.settledAt ?? row.createdAt;
  const laterOk = rows.filter(
    (later) =>
      later.kind === 'agent' &&
      later.requestIndex === row.requestIndex &&
      later.createdAt >= wentWrongAt &&
      later.stateKey === 'done' &&
      later.story.verdict !== 'not_ok',
  );
  if (laterOk.some((later) => later.role === row.role)) {
    return true;
  }
  return (
    isClosedAsDone &&
    (laterOk.some((later) => later.story.made.changedFileCount > 0) ||
      correctedMs.some((at) => at >= wentWrongAt))
  );
};

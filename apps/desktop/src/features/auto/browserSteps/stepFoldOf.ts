import type { StepRow } from './stepRowsOf';

type Params = {
  readonly rows: ReadonlyArray<StepRow>;
  readonly shownCount: number;
};

type RowParams = {
  readonly row: StepRow;
};

export type StepFold = Readonly<{
  older: ReadonlyArray<StepRow>;
  lastFailed: StepRow | null;
  hiddenCount: number;
  hiddenFailedCount: number;
  olderFailedCount: number;
  recent: ReadonlyArray<StepRow>;
}>;

const hasFailed = ({ row }: RowParams): boolean =>
  row.kind === 'over' && row.step.outcome === 'failed';

export const stepFoldOf = ({ rows, shownCount }: Params): StepFold => {
  const at = Math.max(0, rows.length - shownCount);
  const older = rows.slice(0, at);
  const recent = rows.slice(at);
  const olderFailed = older.filter((row) => hasFailed({ row }));
  const lastFailed = recent.some((row) => hasFailed({ row })) ? null : (olderFailed.at(-1) ?? null);
  const keptCount = lastFailed === null ? 0 : 1;
  return {
    older,
    lastFailed,
    hiddenCount: older.length - keptCount,
    hiddenFailedCount: olderFailed.length - keptCount,
    olderFailedCount: olderFailed.length,
    recent,
  };
};

import type { StepRow } from './stepRowsOf';

type Params = {
  readonly rows: ReadonlyArray<StepRow>;
  readonly shownCount: number;
};

export type StepFold = Readonly<{
  older: ReadonlyArray<StepRow>;
  olderFailed: ReadonlyArray<StepRow>;
  hiddenCount: number;
  recent: ReadonlyArray<StepRow>;
}>;

export const stepFoldOf = ({ rows, shownCount }: Params): StepFold => {
  const at = Math.max(0, rows.length - shownCount);
  const older = rows.slice(0, at);
  const olderFailed = older.filter((row) => row.kind === 'over' && row.step.outcome === 'failed');
  return {
    older,
    olderFailed,
    hiddenCount: older.length - olderFailed.length,
    recent: rows.slice(at),
  };
};

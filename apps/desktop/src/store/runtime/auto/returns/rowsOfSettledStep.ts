import type { AutoOutboxRow } from '@goodboy/db';

export type StepRowsParams = Readonly<{
  pending: ReadonlyArray<AutoOutboxRow>;
  isRunning: boolean;
}>;

export const rowsOfSettledStep = ({
  pending,
  isRunning,
}: StepRowsParams): ReadonlyArray<AutoOutboxRow> =>
  isRunning ? pending.filter((row) => row.kind !== 'results') : pending;

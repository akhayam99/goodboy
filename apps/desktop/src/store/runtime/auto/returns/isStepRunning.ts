import type { AutoDelegation, AutoOutboxRow } from '@goodboy/db';

export type StepRunningParams = Readonly<{
  open: ReadonlyArray<AutoDelegation>;
}>;

export const isStepRunning = ({ open }: StepRunningParams): boolean =>
  open.some((delegation) => delegation.state === 'starting' || delegation.state === 'running');

export type StepRowsParams = Readonly<{
  pending: ReadonlyArray<AutoOutboxRow>;
  isRunning: boolean;
}>;

export const rowsOfSettledStep = ({
  pending,
  isRunning,
}: StepRowsParams): ReadonlyArray<AutoOutboxRow> =>
  isRunning ? pending.filter((row) => row.kind !== 'results') : pending;

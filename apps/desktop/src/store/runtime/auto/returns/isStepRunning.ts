import type { AutoDelegation } from '@goodboy/db';
import { launchingIds } from '../slots/launchingIds';
import type { NextToStart } from '../slots/readNextToStart';

export type StepRunningParams = Readonly<{
  open: ReadonlyArray<AutoDelegation>;
  next: NextToStart;
}>;

export const isStepRunning = ({ open, next }: StepRunningParams): boolean =>
  next.queued.length > 0 ||
  open.some(
    (delegation) =>
      delegation.state === 'starting' ||
      delegation.state === 'running' ||
      launchingIds.has(delegation.id),
  );

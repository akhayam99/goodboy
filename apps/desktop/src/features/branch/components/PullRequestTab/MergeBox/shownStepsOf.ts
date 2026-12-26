import type { BranchPrimary, BranchStepVerbs } from '../../../branchPrimary';
import type { BranchDueStep } from '../../../branchStepOf';
import { isLocalStep } from '../../../isLocalStep';
import type { MergeBoxRow } from './mergeBox';

type Params = {
  readonly row: Pick<MergeBoxRow, 'steps'>;
  readonly byStep: BranchStepVerbs;
  readonly isOffline: boolean;
};

type ShownStep = {
  readonly step: BranchDueStep;
  readonly action: BranchPrimary;
};

export const shownStepsOf = ({ row, byStep, isOffline }: Params): ReadonlyArray<ShownStep> =>
  row.steps.flatMap((step) => {
    const action = byStep.get(step);
    return action === undefined || (isOffline && !isLocalStep({ step })) ? [] : [{ step, action }];
  });

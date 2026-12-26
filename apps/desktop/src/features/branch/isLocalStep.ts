import type { BranchStep } from './branchStepOf';

type Params = {
  readonly step: BranchStep;
};

const LOCAL_STEPS: ReadonlySet<BranchStep> = new Set<BranchStep>([
  'answer',
  'apply',
  'fixComments',
  'suggestRun',
  'fixChecks',
  'startCheckFix',
  'resolve',
]);

export const isLocalStep = ({ step }: Params): boolean => LOCAL_STEPS.has(step);

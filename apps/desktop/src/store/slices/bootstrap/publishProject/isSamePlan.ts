import type { FirstCommitPlan } from '@goodboy/types';

type Params = {
  readonly shown: FirstCommitPlan;
  readonly found: FirstCommitPlan;
};

export const isSamePlan = ({ shown, found }: Params): boolean =>
  shown.start === found.start &&
  shown.branch === found.branch &&
  JSON.stringify(shown.entries) === JSON.stringify(found.entries);

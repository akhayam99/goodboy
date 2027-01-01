import type { FirstCommitPlan } from '@goodboy/types';

type Params = {
  readonly plan: FirstCommitPlan;
  readonly included: ReadonlyArray<string>;
  readonly leftOut: ReadonlyArray<string>;
};

export type OfferedChoice = {
  readonly include: ReadonlyArray<string>;
  readonly leaveOut: ReadonlyArray<string>;
};

export const offeredChoiceOf = ({ plan, included, leftOut }: Params): OfferedChoice => {
  const offered = plan.entries.filter(({ canToggle }) => canToggle);
  const outside = new Set(offered.filter(({ isLeftOut }) => isLeftOut).map(({ key }) => key));
  const going = new Set(offered.filter(({ isLeftOut }) => !isLeftOut).map(({ key }) => key));
  return {
    include: included.filter((key) => outside.has(key)),
    leaveOut: leftOut.filter((key) => going.has(key)),
  };
};

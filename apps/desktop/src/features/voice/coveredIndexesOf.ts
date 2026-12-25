import type { Plan } from '../commands/plan';

type Params = {
  readonly plan: Plan | null;
};

export const coveredIndexesOf = ({ plan }: Params): ReadonlyArray<number> =>
  (plan?.steps ?? []).flatMap((step) =>
    step.status === 'needs' && step.pending?.kind === 'confirm'
      ? (step.pending.covers ?? []).map((covered) => covered.index)
      : [],
  );

import type { OutsideGoal } from './types';

type Params = {
  readonly goal: string;
  readonly outside: OutsideGoal | null;
  readonly hasLinkedTask: boolean;
};

export const ownGoalOf = ({ goal, outside, hasLinkedTask }: Params): string => {
  if (outside !== null) {
    return outside.own;
  }
  return hasLinkedTask ? '' : goal;
};

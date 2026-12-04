import { AUTO_TREE_LIMITS } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';

type LimitParams = {
  readonly delegation: AutoDelegation;
};

export const isOverQuestionLimit = ({ delegation }: LimitParams): boolean =>
  delegation.questionCycles + 1 > AUTO_TREE_LIMITS.questionCyclesPerDelegation;

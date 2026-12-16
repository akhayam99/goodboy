import type { StepTargetParams } from './types';

export const answerRefreshKeyOf = ({ planId, stepIndex }: StepTargetParams): string =>
  `answer:${planId}:${stepIndex}`;

import type { DemoStep } from './demoStep';

type Params = {
  readonly step: Pick<DemoStep, 'number' | 'total'>;
};

export const stepLabelOf = ({ step }: Params): string => `${step.number} of ${step.total}`;

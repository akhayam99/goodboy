import type { BrowserStep, BrowserStepWhat } from '@goodboy/types';

type Params = {
  readonly step: Pick<BrowserStep, 'what' | 'outcome' | 'reason'>;
};

const PRESSES: ReadonlySet<BrowserStepWhat> = new Set(['click', 'follow', 'enter']);

export const isUnsureStepOf = ({ step }: Params): boolean =>
  step.outcome === 'failed' && step.reason === 'slow' && PRESSES.has(step.what);

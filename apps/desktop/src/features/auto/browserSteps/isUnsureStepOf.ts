import type { BrowserStep, BrowserStepWhat } from '@goodboy/types';

type Params = {
  readonly step: Pick<BrowserStep, 'what' | 'outcome' | 'reason'>;
};

const MAY_HAVE_LANDED: ReadonlySet<BrowserStepWhat> = new Set([
  'click',
  'follow',
  'enter',
  'attach',
]);

export const isUnsureStepOf = ({ step }: Params): boolean =>
  step.outcome === 'failed' &&
  (step.reason === 'stillUploading' ||
    (step.reason === 'noAnswer' && MAY_HAVE_LANDED.has(step.what)));

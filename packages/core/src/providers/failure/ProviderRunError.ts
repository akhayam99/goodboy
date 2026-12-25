import type { ProviderFailure } from './types';

type Params = {
  readonly failure: ProviderFailure;
};

const NO_REASON = 'The CLI stopped without a reason.';

const runMessageOf = ({ failure }: Params): string => {
  if (failure.cause.kind === 'timeout') {
    return 'The model CLI went quiet for too long and was stopped';
  }
  return failure.reason ?? NO_REASON;
};

export class ProviderRunError extends Error {
  readonly failure: ProviderFailure;

  constructor({ failure }: Params) {
    super(runMessageOf({ failure }));
    this.name = 'ProviderRunError';
    this.failure = failure;
  }
}

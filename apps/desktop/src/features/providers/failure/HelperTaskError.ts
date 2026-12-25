import type { HelperFailure } from './providerFailureTypes';

type Params = {
  readonly failure: HelperFailure;
};

export class HelperTaskError extends Error {
  readonly failure: HelperFailure;

  constructor({ failure }: Params) {
    super(failure.line);
    this.name = 'HelperTaskError';
    this.failure = failure;
  }
}

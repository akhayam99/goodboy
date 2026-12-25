import {
  providerFailureOfError,
  type BackgroundAttempt,
  type ProviderFailure,
} from '@goodboy/core/providers';

type Params = {
  readonly attempt: BackgroundAttempt;
};

export const attemptFailureOf = ({ attempt }: Params): ProviderFailure => {
  const failure = providerFailureOfError({
    error: attempt.cause,
    message: attempt.error,
    providerId: attempt.model.providerId,
  });
  return attempt.failure === 'timeout' && failure.cause.kind === 'other'
    ? { ...failure, cause: { kind: 'timeout' } }
    : failure;
};

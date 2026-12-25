import type { ProviderId } from '@goodboy/types';
import { classifyProviderError } from './classifyProviderError';
import { ProviderRunError } from './ProviderRunError';
import type { ProviderFailure } from './types';
import { withoutCliNoise } from './withoutCliNoise';

type Params = {
  readonly error: unknown;
  readonly message: string;
  readonly providerId: ProviderId;
};

export const providerFailureOfError = ({ error, message, providerId }: Params): ProviderFailure => {
  if (error instanceof ProviderRunError) {
    return error.failure;
  }
  const reason = withoutCliNoise({ text: message });
  return {
    providerId,
    cause: classifyProviderError({ message }),
    reason: reason === '' ? null : reason,
    raw: message.trim(),
  };
};

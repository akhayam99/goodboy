import { classifyProviderError, type ProviderFailureClass } from '@goodboy/core/providers';

type Params = {
  readonly message: string;
};

export const providerFailureOf = ({ message }: Params): ProviderFailureClass | null => {
  const failure = classifyProviderError({ message });
  switch (failure.kind) {
    case 'authentication':
      return 'authentication';
    case 'usage_limit':
      return 'usage_limit';
    case 'rate_limit':
      return 'rate_limit';
    case 'unreachable':
      return 'unreachable';
    case 'model_not_available':
    case 'cli_too_old':
    case 'timeout':
    case 'context_full':
    case 'read_only_unheld':
    case 'other':
      return null;
  }
};

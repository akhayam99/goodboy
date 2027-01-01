import { acpAgentIdOf, customRunOf, providerFlags } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';

type Params = {
  readonly provider: ProviderId;
  readonly model: string | null;
};

export const companyOf = ({ provider, model }: Params): string => {
  const { hasAcpAgent, hasCustomEndpoint } = providerFlags({ id: provider });
  if (model === null || (!hasAcpAgent && !hasCustomEndpoint)) {
    return provider;
  }
  const owner = hasAcpAgent
    ? acpAgentIdOf({ model })
    : (customRunOf({ model })?.providerId ?? model);
  return `${provider}:${owner}`;
};

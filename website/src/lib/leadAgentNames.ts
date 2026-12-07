import INTEGRATED_PROVIDERS from './integratedProviders.json';

export const LEAD_AGENT_NAMES = `${INTEGRATED_PROVIDERS.slice(0, 5)
  .map((provider) => provider.agent)
  .join(', ')} and more`;

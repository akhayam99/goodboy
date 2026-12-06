import INTEGRATED_PROVIDERS from './integratedProviders.json';

const names = INTEGRATED_PROVIDERS.map((provider) => provider.agent);

export const AGENT_NAMES = `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

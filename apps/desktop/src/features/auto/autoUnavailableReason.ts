import type { AppStore } from '../../store/store';

const NO_PROVIDER_REASON = 'Connect a provider to use the Lead.';

type Params = {
  readonly state: Pick<AppStore, 'providers'>;
};

export const autoUnavailableReason = ({ state }: Params): string | null => {
  const isConnected = state.providers.some((entry) => entry.connection === 'connected');
  return isConnected ? null : NO_PROVIDER_REASON;
};

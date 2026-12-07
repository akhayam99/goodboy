import { AUTO_OWN_PROVIDERS } from '@goodboy/core/auto';
import type { AppStore } from '../../store/store';

const NO_PROVIDER_REASON = 'Connect Claude, Codex, Cursor or Gemini to use the Lead.';

type Params = {
  readonly state: Pick<AppStore, 'providers'>;
};

export const autoUnavailableReason = ({ state }: Params): string | null => {
  const isConnected = AUTO_OWN_PROVIDERS.some((provider) =>
    state.providers.some((entry) => entry.id === provider && entry.connection === 'connected'),
  );
  return isConnected ? null : NO_PROVIDER_REASON;
};

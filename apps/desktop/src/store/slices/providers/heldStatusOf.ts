import type { ProviderId } from '@goodboy/types';
import type { ProviderStatus } from '../../../features/providers/providers';
import { statusOfInfo } from '../../../features/providers/statusOfInfo';
import type { AppStore } from '../../store';

type Params = {
  readonly state: AppStore;
  readonly id: ProviderId;
};

export const heldStatusOf = ({ state, id }: Params): ProviderStatus | null => {
  const slots: Partial<Record<ProviderId, ProviderStatus | null>> = {
    anthropic: state.providerStatus,
    cursor: state.cursorStatus,
    codex: state.codexStatus,
    gemini: state.geminiStatus,
  };
  const slot = slots[id];
  if (slot !== undefined) {
    return slot;
  }
  return statusOfInfo({
    id,
    info: state.providers.find((provider) => provider.id === id) ?? null,
  });
};

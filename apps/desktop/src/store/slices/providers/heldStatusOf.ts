import { PROVIDER_FLAGS } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import type { ProviderStatus } from '../../../features/providers/providers';
import { statusOfInfo } from '../../../features/providers/statusOfInfo';
import type { AppStore } from '../../store';

type Params = {
  readonly state: AppStore;
  readonly id: ProviderId;
};

export const heldStatusOf = ({ state, id }: Params): ProviderStatus | null => {
  const slot = PROVIDER_FLAGS[id].statusSlot;
  if (slot !== null) {
    return state[slot];
  }
  return statusOfInfo({
    id,
    info: state.providers.find((provider) => provider.id === id) ?? null,
  });
};

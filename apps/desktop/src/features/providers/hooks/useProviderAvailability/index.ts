import type { ProviderAvailability } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { useAppStore } from '../../../../store';

type Params = {
  readonly providerId: ProviderId;
};

export const useProviderAvailability = ({ providerId }: Params): ProviderAvailability | undefined =>
  useAppStore((state) => state.providerAvailability?.[providerId]);

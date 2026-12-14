import { isAvailabilityStale } from '@goodboy/core/providers';
import type { GetFn } from './types';

type Params = { readonly get: GetFn };

export const ensureFreshAvailability =
  ({ get }: Params) =>
  async (): Promise<void> => {
    const state = get();
    const nowMs = Date.now();
    const isStale = state.providers.some(
      (provider) =>
        provider.connection === 'connected' &&
        isAvailabilityStale({
          checkedAt: state.providerAvailability[provider.id]?.checkedAt ?? null,
          nowMs,
        }),
    );
    if (isStale) {
      await state.checkProviderAvailability();
    }
  };

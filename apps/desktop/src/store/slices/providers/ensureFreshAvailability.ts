import { isAvailabilityStale } from '@goodboy/core/providers';
import { READ_FAILED } from '../notifications/errorRecovery';
import type { GetFn } from './types';

const MAX_WAIT_MS = 8_000;

type Params = { readonly get: GetFn };

export const ensureFreshAvailability =
  ({ get }: Params) =>
  async (): Promise<void> => {
    const state = get();
    const nowMs = Date.now();
    const isStale = Object.values(state.providerAvailability).some(
      (entry) =>
        entry !== undefined &&
        entry.checkedAt !== null &&
        isAvailabilityStale({ checkedAt: entry.checkedAt, nowMs }),
    );
    if (!isStale) {
      return;
    }
    let timer: ReturnType<typeof setTimeout> | null = null;
    const gave = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, MAX_WAIT_MS);
    });
    await Promise.race([
      state.checkProviderAvailability().catch((error: unknown) =>
        state.reportError({
          recovery: READ_FAILED,
          title: "Couldn't check the providers",
          error,
          severity: 'warning',
        }),
      ),
      gave,
    ]);
    if (timer !== null) {
      clearTimeout(timer);
    }
  };

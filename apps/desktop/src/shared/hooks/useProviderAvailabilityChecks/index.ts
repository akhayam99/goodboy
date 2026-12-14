import { useEffect } from 'react';
import { useAppStore } from '../../../store/store';

export const useProviderAvailabilityChecks = (): void => {
  const bootPhase = useAppStore((s) => s.bootPhase);

  useEffect(() => {
    if (bootPhase !== 'ready') {
      return;
    }
    let stop: (() => void) | null = null;
    let isCancelled = false;
    void import('../../../store/runtime/providerAvailability/startAvailabilityChecks').then(
      ({ startAvailabilityChecks }) => {
        if (isCancelled) {
          return;
        }
        stop = startAvailabilityChecks({
          getState: useAppStore.getState,
          subscribe: useAppStore.subscribe,
        });
      },
    );
    return () => {
      isCancelled = true;
      stop?.();
    };
  }, [bootPhase]);
};

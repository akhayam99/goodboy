import { useEffect } from 'react';
import { useAppStore } from '../../../store/store';
import { startAvailabilityChecks } from '../../../store/runtime/providerAvailability/startAvailabilityChecks';

export const useProviderAvailabilityChecks = (): void => {
  const bootPhase = useAppStore((s) => s.bootPhase);

  useEffect(() => {
    if (bootPhase !== 'ready') {
      return;
    }
    return startAvailabilityChecks({
      getState: useAppStore.getState,
      subscribe: useAppStore.subscribe,
    });
  }, [bootPhase]);
};

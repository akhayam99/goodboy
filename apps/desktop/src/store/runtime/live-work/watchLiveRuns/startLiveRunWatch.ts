import { useAppStore } from '../../../store';
import { watchLiveRuns } from './index';

export const startLiveRunWatch = async (): Promise<() => void> =>
  watchLiveRuns({
    get: useAppStore.getState,
    set: useAppStore.setState,
    subscribe: useAppStore.subscribe,
  });

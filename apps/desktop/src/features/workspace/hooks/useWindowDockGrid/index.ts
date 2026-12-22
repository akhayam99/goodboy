import { useEffect } from 'react';
import { useAppStore } from '../../../../store';
import { watchWindowDockGrid } from './watchWindowDockGrid';

export const useWindowDockGrid = (): void => {
  const isHydrated = useAppStore((state) => state.hydrated);

  useEffect(() => {
    if (!isHydrated) {
      return;
    }
    return watchWindowDockGrid({ store: useAppStore });
  }, [isHydrated]);
};

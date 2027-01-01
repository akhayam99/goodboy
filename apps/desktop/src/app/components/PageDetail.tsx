import { useCallback, useSyncExternalStore } from 'react';
import { pageDetailSlot } from '../../shared/components/StudioShell/pageDetailSlot';

export const PageDetail = () => {
  const listen = useCallback((listener: () => void) => pageDetailSlot.subscribe({ listener }), []);
  return useSyncExternalStore(listen, pageDetailSlot.current)?.node ?? null;
};

import { useAppStore } from '../../store';
import { openSettings } from '../settings/openSettings';

export const openStorageCleanup = (): void => {
  const store = useAppStore.getState();
  store.setStorageScope({ kind: 'all' });
  store.focusStorage({ section: 'cleanup' });
  openSettings({ scope: 'app', section: 'storage' });
};

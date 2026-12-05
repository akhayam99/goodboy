import { useAppStore } from '../../store';
import { openSettings } from '../settings/openSettings';

export const openStorageCleanup = (): void => {
  useAppStore.getState().focusStorage({ section: 'cleanup' });
  openSettings({ scope: 'app', section: 'storage' });
};

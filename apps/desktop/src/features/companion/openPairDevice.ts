import { useAppStore } from '../../store';
import { IPHONE_SETTINGS_PLACE } from '../settings/iphoneSettingsPlace';

export const openPairDevice = (): void => {
  useAppStore.getState().navigate({ studio: IPHONE_SETTINGS_PLACE });
};

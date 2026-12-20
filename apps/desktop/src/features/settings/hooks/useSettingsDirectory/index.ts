import { useMemo } from 'react';
import {
  settingsDirectory,
  type SettingsGroup,
} from '../../components/SettingsStudio/settingsDirectory';
import { useSettingsStatus } from '../useSettingsStatus';

export const useSettingsDirectory = (): ReadonlyArray<SettingsGroup> => {
  const status = useSettingsStatus();
  return useMemo(() => settingsDirectory({ status }), [status]);
};

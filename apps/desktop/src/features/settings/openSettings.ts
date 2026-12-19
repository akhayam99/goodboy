import { useAppStore } from '../../store';
import type { SettingsFocus } from './settingsFocus';

type Params = SettingsFocus & Partial<Record<'door', true>>;

export const openSettings = ({ scope, section, row, door: isDoor }: Params): void => {
  useAppStore.getState().navigate({
    studio: {
      kind: 'settings',
      focus: {
        scope,
        ...(section !== undefined && { section }),
        ...(row !== undefined && { row }),
      },
    },
    ...(isDoor === true && { mode: 'replace' }),
  });
};

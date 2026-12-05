import { useAppStore } from '../../store';
import type { SettingsFocus } from './settingsFocus';

type Params = SettingsFocus & Partial<Record<'door', true>>;

export const openSettings = ({ scope, section, flow, row, door: isDoor }: Params): void => {
  useAppStore.getState().navigate({
    studio: {
      kind: 'settings',
      focus: {
        scope,
        ...(section !== undefined && { section }),
        ...(flow !== undefined && { flow }),
        ...(row !== undefined && { row }),
      },
    },
    ...(isDoor === true && { mode: 'replace' }),
  });
};

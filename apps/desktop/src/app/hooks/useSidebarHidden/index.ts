import { useCallback } from 'react';
import { useAppStore } from '../../../store';
import { SETTING_SIDEBAR_HIDDEN } from '../../../features/settings/settings';

type Hidden = {
  readonly isHidden: boolean;
  readonly toggle: () => void;
  readonly show: () => void;
};

export const useSidebarHidden = (): Hidden => {
  const isHidden = useAppStore((state) => state.settings[SETTING_SIDEBAR_HIDDEN] === '1');
  const saveSetting = useAppStore((state) => state.saveSetting);
  const toggle = useCallback(
    () => void saveSetting(SETTING_SIDEBAR_HIDDEN, isHidden ? '0' : '1'),
    [isHidden, saveSetting],
  );
  const show = useCallback(() => void saveSetting(SETTING_SIDEBAR_HIDDEN, '0'), [saveSetting]);
  return { isHidden, toggle, show };
};

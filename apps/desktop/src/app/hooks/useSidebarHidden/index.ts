import { useCallback } from 'react';
import { useAppStore } from '../../../store';
import { CHECK_STATE } from '../../../store/slices/notifications/errorRecovery';
import { SETTING_SIDEBAR_HIDDEN } from '../../../features/settings/settings';

type Hidden = {
  readonly isHidden: boolean;
  readonly toggle: () => void;
  readonly show: () => void;
};

type SaveParams = {
  readonly value: '0' | '1';
};

const saveSidebarHidden = ({ value }: SaveParams): void => {
  const state = useAppStore.getState();
  state.saveSetting(SETTING_SIDEBAR_HIDDEN, value).catch((error: unknown) =>
    state.reportError({
      recovery: CHECK_STATE,
      title: value === '1' ? "Couldn't hide the sidebar" : "Couldn't show the sidebar",
      error,
    }),
  );
};

export const useSidebarHidden = (): Hidden => {
  const isHidden = useAppStore((state) => state.settings[SETTING_SIDEBAR_HIDDEN] === '1');
  const toggle = useCallback(() => saveSidebarHidden({ value: isHidden ? '0' : '1' }), [isHidden]);
  const show = useCallback(() => saveSidebarHidden({ value: '0' }), []);
  return { isHidden, toggle, show };
};

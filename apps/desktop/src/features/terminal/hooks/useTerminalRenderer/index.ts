import { useEffect } from 'react';
import type { TerminalRenderer } from '../../../../shared/components/GenericTerminalPanel/terminalPanelTypes';
import { useAppStore } from '../../../../store';
import { READ_FAILED } from '../../../../store/slices/notifications/errorRecovery';
import { SETTING_TERMINAL_PLAIN_RENDERER } from '../../../settings/settings';

export const useTerminalRenderer = (): TerminalRenderer => {
  const raw = useAppStore((state) => state.settings[SETTING_TERMINAL_PLAIN_RENDERER]);
  const loadSetting = useAppStore((state) => state.loadSetting);
  const reportError = useAppStore((state) => state.reportError);

  useEffect(() => {
    if (raw !== undefined) {
      return;
    }
    loadSetting(SETTING_TERMINAL_PLAIN_RENDERER).catch((error: unknown) => {
      void reportError({
        title: "Couldn't read the terminal setting",
        error,
        recovery: READ_FAILED,
        severity: 'warning',
      });
    });
  }, [raw, loadSetting, reportError]);

  return raw === 'true' ? 'plain' : 'webgl';
};

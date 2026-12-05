import { useEffect } from 'react';
import { Switch } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { READ_FAILED } from '../../../../store/slices/notifications/errorRecovery';
import { useAppSettingSave } from '../../hooks/useAppSettingSave';
import { SETTING_TERMINAL_PLAIN_RENDERER } from '../../settings';
import { SWITCH_SETTING } from '../../switchSetting';
import { SettingRow } from './SettingRow';

const LABEL = 'Plain renderer';
const HELP = 'Draws text without the graphics card. For a terminal that looks broken.';

export const TerminalPlainRendererRow = () => {
  const raw = useAppStore((state) => state.settings[SETTING_TERMINAL_PLAIN_RENDERER]);
  const loadSetting = useAppStore((state) => state.loadSetting);
  const reportError = useAppStore((state) => state.reportError);
  const save = useAppSettingSave({
    settingKey: SETTING_TERMINAL_PLAIN_RENDERER,
    saved: raw === 'true',
    ...SWITCH_SETTING,
    failureTitle: "Couldn't save the terminal setting",
  });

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

  return (
    <SettingRow
      label={LABEL}
      rowKey="terminal-plain-renderer"
      help={HELP}
      isChanged={save.value}
      onReset={() => void save.save({ value: false })}
      save={save}
    >
      <Switch
        ariaLabel={LABEL}
        checked={save.value}
        onChange={(isOn) => void save.save({ value: isOn })}
      />
    </SettingRow>
  );
};

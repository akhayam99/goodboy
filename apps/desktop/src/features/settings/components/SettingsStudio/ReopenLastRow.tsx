import { useEffect } from 'react';
import { Switch } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { READ_FAILED } from '../../../../store/slices/notifications/errorRecovery';
import { SETTING_REOPEN_LAST } from '../../settings';
import { useAppSettingSave } from '../../hooks/useAppSettingSave';
import { SWITCH_SETTING, type SwitchValue } from '../../switchSetting';
import { SettingRow } from './SettingRow';

const LABEL = 'Go back to the last workspace';

const encode = ({ value: isOn }: SwitchValue): string => (isOn ? '1' : '0');

export const ReopenLastRow = () => {
  const raw = useAppStore((state) => state.settings[SETTING_REOPEN_LAST]);
  const loadSetting = useAppStore((state) => state.loadSetting);
  const reportError = useAppStore((state) => state.reportError);
  const save = useAppSettingSave({
    settingKey: SETTING_REOPEN_LAST,
    saved: raw === '1',
    display: SWITCH_SETTING.display,
    encode,
    failureTitle: "Couldn't save what opens at launch",
  });

  useEffect(() => {
    if (raw !== undefined) {
      return;
    }
    void loadSetting(SETTING_REOPEN_LAST).catch((error: unknown) =>
      reportError({ recovery: READ_FAILED, title: "Couldn't read what opens at launch", error }),
    );
  }, [raw, loadSetting, reportError]);

  return (
    <SettingRow
      label={LABEL}
      rowKey="reopen-last"
      isChanged={save.value}
      onReset={() => void save.save({ value: false })}
      save={save}
    >
      <Switch
        ariaLabel={LABEL}
        checked={save.value}
        onChange={(isNext) => void save.save({ value: isNext })}
      />
    </SettingRow>
  );
};

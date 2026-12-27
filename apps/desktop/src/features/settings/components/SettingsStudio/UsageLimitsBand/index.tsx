import { useEffect } from 'react';
import { Band, Switch } from '@goodboy/ui';
import { useAppStore } from '../../../../../store';
import { READ_FAILED } from '../../../../../store/slices/notifications/errorRecovery';
import { useAppSettingSave } from '../../../hooks/useAppSettingSave';
import { SETTING_LIMIT_CONTINUE_ON_RESET } from '../../../settings';
import { SWITCH_SETTING } from '../../../switchSetting';
import { LIMIT_CONTINUE_COPY } from '../../../limitContinueCopy';
import { SettingRow } from '../SettingRow';

export const UsageLimitsBand = () => {
  const raw = useAppStore((state) => state.settings[SETTING_LIMIT_CONTINUE_ON_RESET]);
  const loadSetting = useAppStore((state) => state.loadSetting);
  const reportError = useAppStore((state) => state.reportError);
  const save = useAppSettingSave({
    settingKey: SETTING_LIMIT_CONTINUE_ON_RESET,
    saved: raw === SWITCH_SETTING.encode({ value: true }),
    encode: SWITCH_SETTING.encode,
    display: SWITCH_SETTING.display,
    failureTitle: "Couldn't save the usage limit setting",
  });

  useEffect(() => {
    if (raw !== undefined) {
      return;
    }
    void loadSetting(SETTING_LIMIT_CONTINUE_ON_RESET).catch((error: unknown) =>
      reportError({
        recovery: READ_FAILED,
        title: "Couldn't read the usage limit setting",
        error,
      }),
    );
  }, [raw, loadSetting, reportError]);

  return (
    <Band inset="content" label={LIMIT_CONTINUE_COPY.band} headingLevel={2}>
      <div className="flex flex-col">
        <SettingRow
          label={LIMIT_CONTINUE_COPY.label}
          rowKey="continue-after-limit"
          help={LIMIT_CONTINUE_COPY.help}
          isChanged={save.value}
          onReset={() => void save.save({ value: false })}
          save={save}
        >
          <Switch
            ariaLabel={LIMIT_CONTINUE_COPY.label}
            checked={save.value}
            onChange={(isNext) => void save.save({ value: isNext })}
          />
        </SettingRow>
      </div>
    </Band>
  );
};

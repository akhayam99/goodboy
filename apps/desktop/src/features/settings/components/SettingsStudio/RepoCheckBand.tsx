import { useEffect } from 'react';
import { Band, Switch } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { SETTING_REPO_CHECK_MINUTES } from '../../settings';
import {
  DEFAULT_REPO_CHECK_MINUTES,
  repoCheckMinutesOf,
} from '../../../workspace/repoCheckMinutesOf';
import { READ_FAILED } from '../../../../store/slices/notifications/errorRecovery';
import { useAppSettingSave } from '../../hooks/useAppSettingSave';
import { SWITCH_SETTING, type SwitchValue } from '../../switchSetting';
import { WorktreePlaceRow } from '../../../storage/components/StoragePage/WorktreePlaceRow';
import { SettingRow } from './SettingRow';

type MinutesParams = {
  readonly minutes: number;
};

const helpOf = ({ minutes }: MinutesParams): string =>
  minutes === 0
    ? 'Only when you ask for it.'
    : `Every ${minutes} minutes. Your files stay as they are.`;

const encode = ({ value: isOn }: SwitchValue): string =>
  String(isOn ? DEFAULT_REPO_CHECK_MINUTES : 0);

export const RepoCheckBand = () => {
  const raw = useAppStore((state) => state.settings[SETTING_REPO_CHECK_MINUTES]);
  const loadSetting = useAppStore((state) => state.loadSetting);
  const reportError = useAppStore((state) => state.reportError);
  const minutes = repoCheckMinutesOf({ value: raw });
  const save = useAppSettingSave({
    settingKey: SETTING_REPO_CHECK_MINUTES,
    saved: minutes > 0,
    encode,
    display: SWITCH_SETTING.display,
    failureTitle: "Couldn't save how often to check the repositories",
  });

  useEffect(() => {
    if (raw !== undefined) {
      return;
    }
    void loadSetting(SETTING_REPO_CHECK_MINUTES).catch((error: unknown) =>
      reportError({
        recovery: READ_FAILED,
        title: "Couldn't read how often to check the repositories",
        error,
      }),
    );
  }, [raw, loadSetting, reportError]);

  return (
    <Band inset="content" label="Git" headingLevel={2}>
      <div className="flex flex-col">
        <SettingRow
          label="Look for new commits"
          rowKey="check-origin"
          help={helpOf({ minutes })}
          isChanged={!save.value}
          onReset={() => void save.save({ value: true })}
          save={save}
        >
          <Switch
            ariaLabel="Look for new commits"
            checked={save.value}
            onChange={(isOn) => void save.save({ value: isOn })}
          />
        </SettingRow>
        <WorktreePlaceRow />
      </div>
    </Band>
  );
};

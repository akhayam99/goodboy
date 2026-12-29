import { useCallback } from 'react';
import { Switch } from '@goodboy/ui';
import { SettingsFold } from '../../../../../../shared/components/SettingsFold';
import { useAwayAlertsStore } from '../../../../../notifications/away/awayAlertsStore';
import { CALL_CHIP_DETAILS, CALL_CHIP_HELP, CALL_CHIP_LABEL } from '../../../../callChipHelp';
import { useSettingSave } from '../../../../hooks/useSettingSave';
import { settingRowKey } from '../../../../settingRowKey';
import { SWITCH_SETTING } from '../../../../switchSetting';
import { SettingRow } from '../../SettingRow';
import { isOffered } from '../../../../../../shared/platform/isOffered';
import { computerWord } from '../../../../../../shared/platform/computerWord';

type WriteParams<Value> = {
  readonly value: Value;
};

export const CallPromptRow = () => {
  const isCallChipOn = useAwayAlertsStore((state) => state.isCallChipOn);
  const setCallChip = useAwayAlertsStore((state) => state.setCallChip);

  const write = useCallback(
    async ({ value: isOn }: WriteParams<boolean>) => {
      if (!setCallChip({ isOn })) {
        throw new Error(`This ${computerWord()} did not keep the change.`);
      }
    },
    [setCallChip],
  );
  const callChip = useSettingSave({
    rowKey: settingRowKey({ workspaceId: null, row: 'callChip' }),
    saved: isCallChipOn,
    write,
    display: SWITCH_SETTING.display,
    failureTitle: "Couldn't save the call prompt",
  });

  return (
    <div className="flex flex-col gap-tight">
      <SettingRow
        label={CALL_CHIP_LABEL}
        rowKey="call-chip"
        help={CALL_CHIP_HELP}
        isChanged={!callChip.value}
        onReset={() => void callChip.save({ value: true })}
        save={callChip}
      >
        <Switch
          ariaLabel={CALL_CHIP_LABEL}
          checked={callChip.value}
          onChange={(isNext) => void callChip.save({ value: isNext })}
        />
      </SettingRow>
      {isOffered({ thing: 'transcripts' }) ? (
        <SettingsFold label="What it looks at">
          <p className="text-meta text-muted-foreground">{CALL_CHIP_DETAILS}</p>
        </SettingsFold>
      ) : null}
    </div>
  );
};

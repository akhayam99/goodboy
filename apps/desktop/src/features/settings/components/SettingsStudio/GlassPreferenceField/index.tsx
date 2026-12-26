import { Switch } from '@goodboy/ui';
import { switchMaterial, useAppliedMaterial } from '../../../../../shared/lib/material';
import { GLASS_HELP, GLASS_LABEL } from '../../../glassHelp';
import { SettingRow } from '../SettingRow';

export const GlassPreferenceField = () => {
  const isOn = useAppliedMaterial() === 'glass';

  return (
    <SettingRow
      label={GLASS_LABEL}
      rowKey="glass"
      help={GLASS_HELP}
      isChanged={isOn}
      onReset={() => switchMaterial({ to: 'solid' })}
    >
      <Switch
        ariaLabel={GLASS_LABEL}
        checked={isOn}
        onChange={(isNext) => switchMaterial({ to: isNext ? 'glass' : 'solid' })}
      />
    </SettingRow>
  );
};

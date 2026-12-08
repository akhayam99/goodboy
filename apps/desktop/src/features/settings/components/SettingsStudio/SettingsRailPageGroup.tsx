import type { SettingsScopeChange } from '../../settingsFocus';
import type { SettingsGroup } from './settingsDirectory';
import { SettingsRailHeading } from './SettingsRailHeading';
import { SettingsRailPageList } from './SettingsRailPageList';

type Props = {
  readonly group: SettingsGroup;
  readonly pageKey: string | null;
  readonly onSelect: (params: SettingsScopeChange) => void;
};

export const SettingsRailPageGroup = ({ group, pageKey, onSelect }: Props) => (
  <div data-settings-group={group.scope} className="flex flex-col gap-tight">
    <SettingsRailHeading label={group.label} />
    <SettingsRailPageList group={group} pageKey={pageKey} onSelect={onSelect} />
  </div>
);

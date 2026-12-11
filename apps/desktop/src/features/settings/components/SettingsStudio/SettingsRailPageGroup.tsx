import type { SettingsScopeChange } from '../../settingsFocus';
import type { SettingsGroup } from './settingsDirectory';
import { SettingsRailHeading } from './SettingsRailHeading';
import { SettingsRailPageList } from './SettingsRailPageList';

type Props = {
  readonly group: SettingsGroup;
  readonly pageKey: string | null;
  readonly hasHeading: boolean;
  readonly onSelect: (params: SettingsScopeChange) => void;
};

export const SettingsRailPageGroup = ({ group, pageKey, hasHeading, onSelect }: Props) => (
  <div data-settings-group={group.scope} className="flex flex-col gap-tight">
    {hasHeading ? <SettingsRailHeading label={group.label} /> : null}
    <SettingsRailPageList group={group} pageKey={pageKey} onSelect={onSelect} />
  </div>
);

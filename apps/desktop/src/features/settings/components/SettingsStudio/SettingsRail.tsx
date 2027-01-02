import { PANE_RHYTHM, cn } from '@goodboy/ui';
import { useCurrentWorkspace } from '../../../../store';
import type { SettingsScopeChange } from '../../settingsFocus';
import type { SettingsGroup } from './settingsDirectory';
import { SettingsRailPageGroup } from './SettingsRailPageGroup';
import { SettingsRailWorkspaceGroup } from './SettingsRailWorkspaceGroup';

type Props = {
  readonly pageKey: string | null;
  readonly groups: ReadonlyArray<SettingsGroup>;
  readonly onSelect: (params: SettingsScopeChange) => void;
};

export const SettingsRail = ({ pageKey, groups, onSelect }: Props) => {
  const workspace = useCurrentWorkspace();
  const app = groups.find((group) => group.scope === 'app');

  return (
    <nav
      aria-label="Settings pages"
      className={cn('flex flex-col gap-section', PANE_RHYTHM.navRail.body)}
    >
      {app === undefined ? null : (
        <SettingsRailPageGroup group={app} pageKey={pageKey} onSelect={onSelect} />
      )}
      {workspace === null ? null : <SettingsRailWorkspaceGroup name={workspace.name} />}
    </nav>
  );
};

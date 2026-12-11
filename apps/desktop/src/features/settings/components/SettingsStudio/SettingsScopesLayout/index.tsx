import type { ReactNode } from 'react';
import {
  ScrollFade,
  StudioRailLayout,
  useStudioRailFold,
  type StudioRailPlacement,
} from '@goodboy/ui';
import type { SettingsScopeChange } from '../../../settingsFocus';
import type { SettingsGroup } from '../settingsDirectory';
import { SettingsRail } from '../SettingsRail';

const SETTINGS_RAIL_FOLDED_BY_DEFAULT_BELOW = 1200;

type Props = {
  readonly pageKey: string | null;
  readonly groups: ReadonlyArray<SettingsGroup>;
  readonly workspaceName: string | null;
  readonly onScopeChange: (params: SettingsScopeChange) => void;
  readonly placement: StudioRailPlacement;
  readonly detail: ReactNode;
};

export const SettingsScopesLayout = ({
  pageKey,
  groups,
  workspaceName,
  onScopeChange,
  placement,
  detail,
}: Props) => {
  const fold = useStudioRailFold({
    surface: 'settings',
    foldedByDefaultBelow: SETTINGS_RAIL_FOLDED_BY_DEFAULT_BELOW,
  });
  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1">
      <StudioRailLayout
        railLabel="Settings scopes"
        railWidth="narrow"
        surface="settings"
        placement={placement}
        isCollapsed={fold.isCollapsed}
        onCollapsedChange={fold.setFolded}
        rail={
          <ScrollFade className="min-h-0 flex-1" fadeFrom="background">
            <SettingsRail
              pageKey={pageKey}
              groups={groups}
              workspaceName={workspaceName}
              onSelect={onScopeChange}
            />
          </ScrollFade>
        }
        detail={detail}
        detailClassName="@container"
      />
    </div>
  );
};

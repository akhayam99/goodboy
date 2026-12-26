import { useEffect, useEffectEvent, useMemo } from 'react';
import type { StudioRailPlacement } from '@goodboy/ui';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../../shared/components/conceptIcons';
import { StudioDetail } from '../../../../shared/components/StudioShell/StudioDetail';
import { StudioShell } from '../../../../shared/components/StudioShell';
import { useAppStore } from '../../../../store';
import { openWorkspacePage } from '../../../workspace/openWorkspacePage';
import { AppScopePanel } from './AppScopePanel';
import { SettingsScopesLayout } from './SettingsScopesLayout';
import { appSectionPage } from '../../pages/appSectionPage';
import { UPDATES_SECTION_ID, appSectionOf } from '../../pages/appSections';
import type { SettingsFocus, SettingsScopeChange } from '../../settingsFocus';
import { useSettingsStatus } from '../../hooks/useSettingsStatus';
import { useIsIphonePaired } from '../../hooks/useIsIphonePaired';
import { settingsDirectory, settingsPageKey } from './settingsDirectory';
import { resolveSettingsFocus } from './resolveSettingsFocus';
import { SettingRowFocusContext } from '../../settingRowFocusContext';

type Props = {
  readonly focus: SettingsFocus;
  readonly onScopeChange: (params: SettingsScopeChange) => void;
  readonly onClose: () => void;
  readonly railPlacement?: StudioRailPlacement;
};

type SamePageParams = {
  readonly left: SettingsFocus;
  readonly right: SettingsFocus;
};

const isSamePage = ({ left, right }: SamePageParams): boolean =>
  left.scope === right.scope && left.section === right.section;

export const SettingsStudio = ({
  focus: requestedFocus,
  onScopeChange,
  onClose,
  railPlacement = 'chrome',
}: Props) => {
  const status = useSettingsStatus();
  const isIphonePaired = useIsIphonePaired();
  const groups = useMemo(
    () => settingsDirectory({ status, isIphonePaired }),
    [status, isIphonePaired],
  );
  const lastFocus = useAppStore((state) => state.lastSettingsFocus);
  const rememberFocus = useAppStore((state) => state.rememberSettingsFocus);
  const focus = resolveSettingsFocus({ focus: requestedFocus, last: lastFocus, groups });
  const isWorkspaceFocus = focus.scope === 'workspace';
  const isRedirect = !isWorkspaceFocus && !isSamePage({ left: focus, right: requestedFocus });
  const pageKey = settingsPageKey({ section: focus.section });

  const redirect = useEffectEvent(() => onScopeChange(focus));
  const openWorkspace = useEffectEvent(() =>
    openWorkspacePage({ section: focus.section, row: focus.row, isReplace: true }),
  );
  const rememberPage = useEffectEvent(() =>
    rememberFocus({
      scope: 'app',
      ...(focus.section !== undefined && { section: focus.section }),
    }),
  );

  useEffect(() => {
    if (isRedirect) {
      redirect();
    }
  }, [isRedirect]);

  useEffect(() => {
    if (isWorkspaceFocus) {
      openWorkspace();
    }
  }, [isWorkspaceFocus]);

  useEffect(() => {
    if (!isWorkspaceFocus) {
      rememberPage();
    }
  }, [pageKey, isWorkspaceFocus]);

  const row = focus.row ?? null;
  const rowFocus = useMemo(
    () => ({
      row,
      onShown: () =>
        onScopeChange({
          scope: 'app',
          ...(focus.section !== undefined && { section: focus.section }),
        }),
    }),
    [row, focus.section, onScopeChange],
  );

  return (
    <StudioShell
      icon={CONCEPT_ICONS.settings}
      tone={CONCEPT_TONE.settings}
      title="Settings"
      page={appSectionPage({ section: appSectionOf({ section: focus.section }) })}
      onClose={onClose}
    >
      {() => (
        <div className="relative flex min-h-0 min-w-0 flex-1">
          <SettingsScopesLayout
            pageKey={pageKey}
            groups={groups}
            onScopeChange={onScopeChange}
            placement={railPlacement}
            detail={
              <StudioDetail>
                <div data-settings-detail="" className="h-full min-h-0 min-w-0">
                  <SettingRowFocusContext value={rowFocus}>
                    {isWorkspaceFocus ? null : (
                      <AppScopePanel
                        section={appSectionOf({ section: focus.section })}
                        isUpdatesFocused={focus.section === UPDATES_SECTION_ID}
                      />
                    )}
                  </SettingRowFocusContext>
                </div>
              </StudioDetail>
            }
          />
        </div>
      )}
    </StudioShell>
  );
};

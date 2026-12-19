import { useEffect, useEffectEvent, useMemo, type ReactNode } from 'react';
import type { StudioRailPlacement } from '@goodboy/ui';
import type { Workspace } from '@goodboy/types';
import { DefaultsPanel } from '../../../providers/components/ProviderStudio/DefaultsPanel';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../../shared/components/conceptIcons';
import { StudioDetail } from '../../../../shared/components/StudioShell/StudioDetail';
import { StudioShell } from '../../../../shared/components/StudioShell';
import { useAppStore } from '../../../../store';
import { AppScopePanel } from './AppScopePanel';
import { SettingsScopesLayout } from './SettingsScopesLayout';
import { settingsScopeAvailable } from './settingsScopes';
import { UPDATES_SECTION_ID, appSectionOf } from '../../pages/appSections';
import type { SettingsFocus, SettingsPageScope, SettingsScopeChange } from '../../settingsFocus';
import { WorkspaceScopePanel } from './WorkspaceScopePanel';
import { useSettingsStatus } from '../../hooks/useSettingsStatus';
import { useIsIphonePaired } from '../../hooks/useIsIphonePaired';
import { MODELS_PAGE_SECTION } from '../../isModelsPage';
import { WORKFLOWS_PAGE_SECTION } from '../../workflowsPage';
import { RUN_DEFAULTS_PLACE, WORKFLOWS_TAB_PLACE } from '../../../workflows/workflowsPlace';
import { settingsDirectory, settingsPageKey } from './settingsDirectory';
import { pageFocusOf, resolveSettingsFocus } from './resolveSettingsFocus';
import { workspacePageOf } from '../../pages/workspacePages';
import { SettingRowFocusContext } from '../../settingRowFocusContext';
import { isRunDefaultsFocus } from '../../settingRows';

type Props = {
  readonly currentWorkspace: Workspace | null;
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

const pageScopeOf = ({
  focus,
  hasWorkspace,
}: {
  readonly focus: SettingsFocus;
  readonly hasWorkspace: boolean;
}): SettingsPageScope => {
  if (focus.scope === 'home') {
    return 'app';
  }
  return settingsScopeAvailable({ scope: focus.scope, hasWorkspace }) ? focus.scope : 'app';
};

export const SettingsStudio = ({
  currentWorkspace,
  focus: requestedFocus,
  onScopeChange,
  onClose,
  railPlacement = 'chrome',
}: Props) => {
  const hasWorkspace = currentWorkspace !== null;
  const workspaceId = currentWorkspace?.id ?? null;
  const workspaceName = currentWorkspace?.name ?? null;
  const status = useSettingsStatus({ workspaceId });
  const isIphonePaired = useIsIphonePaired();
  const groups = useMemo(
    () => settingsDirectory({ status, workspaceName, isIphonePaired }),
    [status, workspaceName, isIphonePaired],
  );
  const lastFocus = useAppStore((state) => state.lastSettingsFocus);
  const rememberFocus = useAppStore((state) => state.rememberSettingsFocus);
  const navigate = useAppStore((state) => state.navigate);
  const setEveryRunFocusRow = useAppStore((state) => state.setEveryRunFocusRow);
  const focus = resolveSettingsFocus({ focus: requestedFocus, last: lastFocus, groups });
  const isRedirect = !isSamePage({ left: focus, right: requestedFocus });
  const isRunDefaults = hasWorkspace && isRunDefaultsFocus(focus);
  const isWorkflows =
    hasWorkspace &&
    focus.scope === 'workspace' &&
    workspacePageOf({ section: focus.section }) === WORKFLOWS_PAGE_SECTION;
  const isHandedToWorkspacePage = isRunDefaults || isWorkflows;
  const availableScope = pageScopeOf({ focus, hasWorkspace });
  const pageKey = settingsPageKey({ scope: availableScope, section: focus.section });

  const redirect = useEffectEvent(() => onScopeChange(focus));
  const openWorkspacePage = useEffectEvent(() => {
    if (isRunDefaults) {
      setEveryRunFocusRow({ row: focus.row ?? null });
    }
    navigate({
      studio: isRunDefaults ? RUN_DEFAULTS_PLACE : WORKFLOWS_TAB_PLACE,
      mode: 'replace',
    });
  });
  const rememberPage = useEffectEvent(() =>
    rememberFocus(pageFocusOf({ scope: availableScope, focus })),
  );

  useEffect(() => {
    if (isRedirect) {
      redirect();
    }
  }, [isRedirect]);

  useEffect(() => {
    if (isHandedToWorkspacePage) {
      openWorkspacePage();
    }
  }, [isHandedToWorkspacePage]);

  useEffect(() => {
    if (!isHandedToWorkspacePage) {
      rememberPage();
    }
  }, [pageKey, isHandedToWorkspacePage]);

  const row = focus.row ?? null;
  const rowFocus = useMemo(
    () => ({
      row,
      onShown: () =>
        onScopeChange({
          scope: focus.scope,
          ...(focus.section !== undefined && { section: focus.section }),
        }),
    }),
    [row, focus.scope, focus.section, onScopeChange],
  );

  const workspace = availableScope === 'workspace' ? currentWorkspace : null;
  const focusSection = focus.section === MODELS_PAGE_SECTION ? undefined : focus.section;

  const renderDetail = (requestClose: () => void): ReactNode => {
    if (isHandedToWorkspacePage) {
      return null;
    }
    if (workspace !== null && workspacePageOf({ section: focus.section }) === MODELS_PAGE_SECTION) {
      return (
        <DefaultsPanel
          workspaceId={workspace.id}
          scopeLabel={workspace.name}
          {...(focusSection !== undefined && { focusSection })}
        />
      );
    }
    if (workspace !== null) {
      return (
        <WorkspaceScopePanel
          key={`workspace:${focus.flow ?? ''}`}
          workspaceId={workspace.id}
          section={focus.section}
          initialFlow={focus.flow}
          requestClose={requestClose}
        />
      );
    }
    return (
      <AppScopePanel
        section={appSectionOf({ section: focus.section })}
        isUpdatesFocused={focus.section === UPDATES_SECTION_ID}
      />
    );
  };

  return (
    <StudioShell
      icon={CONCEPT_ICONS.settings}
      tone={CONCEPT_TONE.settings}
      title="Settings"
      onClose={onClose}
    >
      {(requestClose) => (
        <div className="relative flex min-h-0 min-w-0 flex-1">
          <SettingsScopesLayout
            pageKey={pageKey}
            groups={groups}
            workspaceName={workspaceName}
            onScopeChange={onScopeChange}
            placement={railPlacement}
            detail={
              <StudioDetail>
                <div data-settings-detail="" className="h-full min-h-0 min-w-0">
                  <SettingRowFocusContext value={rowFocus}>
                    {renderDetail(requestClose)}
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

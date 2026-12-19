import { useCallback, useMemo } from 'react';
import type { Workspace } from '@goodboy/types';
import { PaneShell } from '@goodboy/ui';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../shared/components/conceptIcons';
import { StudioShell } from '../../../shared/components/StudioShell';
import { NAMES } from '../../../shared/utils/names';
import { useAppStore } from '../../../store';
import { PageGuideButton } from '../../../features/help/PageGuideButton';
import { WorkspaceSettingsFlow } from '../../../features/settings/components/SettingsStudio/WorkspaceSettingsFlow';
import { SettingRowFocusContext } from '../../../features/settings/settingRowFocusContext';
import type { SettingsFlow } from '../../../features/settings/settingsFocus';
import { workspaceTabOf, type WorkspaceTab } from '../../../features/workspace/workspaceTab';
import { WORKSPACE_TAB_BODIES } from './tabBodies';
import { WorkspaceActions } from './WorkspaceActions';
import { WorkspaceHeading } from './WorkspaceHeading';
import { WorkspaceTabs } from './WorkspaceTabs';

type Props = {
  readonly workspace: Workspace;
  readonly tab: string | null;
  readonly section: string | null;
  readonly row: string | null;
  readonly flow: SettingsFlow | null;
  readonly onClose: () => void;
};

export const WorkspacePage = ({ workspace, tab, section, row, flow, onClose }: Props) => {
  const amendStudio = useAppStore((state) => state.amendStudio);
  const current = workspaceTabOf({ tab });
  const selectTab = useCallback(
    (next: WorkspaceTab) =>
      amendStudio({ studio: { kind: 'workspace', tab: next, section: null } }),
    [amendStudio],
  );
  const changeFlow = useCallback(
    (next: SettingsFlow | null) =>
      amendStudio({ studio: { kind: 'workspace', tab: current, section, flow: next } }),
    [amendStudio, current, section],
  );
  const rowFocus = useMemo(
    () => ({
      row,
      onShown: () => amendStudio({ studio: { kind: 'workspace', tab: current, section } }),
    }),
    [row, amendStudio, current, section],
  );
  const Body = WORKSPACE_TAB_BODIES[current];
  return (
    <StudioShell
      icon={CONCEPT_ICONS.workspace}
      tone={CONCEPT_TONE.workspace}
      title={NAMES.workspacePage}
      onClose={onClose}
    >
      {(requestClose) => (
        <PaneShell
          page="workspace"
          scroll="body"
          title={<WorkspaceHeading workspace={workspace} />}
          guide={<PageGuideButton />}
          actions={
            current === 'rules' ? (
              <WorkspaceActions workspaceId={workspace.id} onOpenFlow={changeFlow} />
            ) : undefined
          }
          tabs={<WorkspaceTabs workspaceId={workspace.id} value={current} onChange={selectTab} />}
          subheader={
            flow === null || current !== 'rules' ? undefined : (
              <WorkspaceSettingsFlow
                key={flow}
                workspaceId={workspace.id}
                scope="all"
                mode={flow}
                onClose={() => changeFlow(null)}
              />
            )
          }
        >
          <SettingRowFocusContext value={rowFocus}>
            <Body
              key={current}
              workspaceId={workspace.id}
              section={section}
              requestClose={requestClose}
            />
          </SettingRowFocusContext>
        </PaneShell>
      )}
    </StudioShell>
  );
};

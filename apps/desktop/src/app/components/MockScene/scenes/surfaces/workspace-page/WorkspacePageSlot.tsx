import { WorkspacePage } from '../../../../WorkspacePage';
import { useAppStore } from '../../../../../../store';
import { SETTINGS_WORKSPACE } from '../../audit/settingsSeed';

const noop = () => undefined;

export const WorkspacePageSlot = () => {
  const studio = useAppStore((state) => state.appStudio);
  const workspace = useAppStore(
    (state) => state.workspaces.find((candidate) => candidate.id === SETTINGS_WORKSPACE.id) ?? null,
  );
  if (studio?.kind !== 'workspace') {
    return null;
  }
  return (
    <WorkspacePage
      workspace={workspace ?? SETTINGS_WORKSPACE}
      tab={studio.tab}
      section={studio.section ?? null}
      row={studio.row ?? null}
      flow={studio.flow ?? null}
      onClose={noop}
    />
  );
};

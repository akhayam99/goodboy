import { WorkspacePage } from '../../../../WorkspacePage';
import { useAppStore } from '../../../../../../store';
import { SETTINGS_WORKSPACE } from '../../audit/settingsSeed';

const noop = () => undefined;

export const WorkspacePageSlot = () => {
  const studio = useAppStore((state) => state.appStudio);
  if (studio?.kind !== 'workspace') {
    return null;
  }
  return (
    <WorkspacePage
      workspace={SETTINGS_WORKSPACE}
      tab={studio.tab}
      section={studio.section ?? null}
      row={studio.row ?? null}
      flow={studio.flow ?? null}
      onClose={noop}
    />
  );
};

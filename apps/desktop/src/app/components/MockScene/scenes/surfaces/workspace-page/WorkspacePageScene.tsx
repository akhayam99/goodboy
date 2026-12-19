import { useEffect, useState } from 'react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import type { WorkspaceTab } from '../../../../../../features/workspace/workspaceTab';
import { useAppStore } from '../../../../../../store';
import { StudioFrame } from '../../../../StudioFrame';
import { SETTINGS_PROJECTS_SEEDS } from '../../u24/settings-projects/settingsProjectsSeed';
import { installSettingsInvokeMocks } from '../../audit/installSettingsInvokeMocks';
import { seedSettingsBase } from '../../audit/settingsSeed';
import { StudioFrame as SceneStudioFrame } from '../../StudioFrame';
import { WorkspacePageSlot } from './WorkspacePageSlot';

type Props = {
  readonly tab: WorkspaceTab;
  readonly section?: string;
  readonly row?: string;
  readonly seed?: () => void;
};

const noop = () => undefined;

export const WorkspacePageScene = ({ tab, section, row, seed = noop }: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    installSettingsInvokeMocks();
    seedSettingsBase();
    SETTINGS_PROJECTS_SEEDS.rows();
    seed();
    useAppStore.getState().navigate({
      studio: {
        kind: 'workspace',
        tab,
        section: section ?? null,
        ...(row !== undefined && { row }),
      },
    });
    setIsReady(true);
  }, [tab, section, row, seed]);

  if (!isReady) {
    return null;
  }

  return (
    <ToastProvider>
      <SceneStudioFrame
        target={{ place: null, tool: null }}
        columnPlace="workspacePage"
        main={
          <StudioFrame kind="workspace" onClose={noop} placement="content">
            <WorkspacePageSlot />
          </StudioFrame>
        }
      />
    </ToastProvider>
  );
};

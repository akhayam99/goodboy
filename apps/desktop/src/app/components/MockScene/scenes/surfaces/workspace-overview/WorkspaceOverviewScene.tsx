import { useEffect, useState } from 'react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import { useAppStore } from '../../../../../../store';
import { StudioFrame } from '../../../../StudioFrame';
import { StudioFrame as SceneStudioFrame } from '../../StudioFrame';
import { WorkspacePageSlot } from '../workspace-page/WorkspacePageSlot';
import { installOverviewIpc, seedWorkspaceOverview, type OverviewSeedMode } from './overviewSeed';

type Props = {
  readonly mode: OverviewSeedMode;
};

const noop = () => undefined;

export const WorkspaceOverviewScene = ({ mode }: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    installOverviewIpc({ mode });
    seedWorkspaceOverview({ mode });
    useAppStore
      .getState()
      .navigate({ studio: { kind: 'workspace', tab: 'overview', section: null } });
    setIsReady(true);
  }, [mode]);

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

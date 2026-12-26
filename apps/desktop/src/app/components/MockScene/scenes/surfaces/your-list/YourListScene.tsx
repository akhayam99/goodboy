import { useEffect, useState } from 'react';
import { YourListStudio } from '../../../../../../features/capture/components/YourListStudio';
import { useAppStore } from '../../../../../../store';
import { seedBoardScene, WORKSPACE_ID } from '../../BoardScene';
import { StudioFrame as AppStudioFrame } from '../../../../StudioFrame';
import { StudioFrame as ShellStudioFrame } from '../../StudioFrame';
import { installYourListScene } from './yourListSceneSeed';

const NOOP = () => undefined;

export const YourListScene = () => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    installYourListScene();
    seedBoardScene();
    useAppStore.setState({ currentWorkspaceId: WORKSPACE_ID });
    setIsReady(true);
  }, []);

  if (!isReady) {
    return null;
  }
  return (
    <ShellStudioFrame
      target={{ place: null, tool: null }}
      columnPlace="yourList"
      main={
        <AppStudioFrame kind="yourList" onClose={NOOP}>
          <YourListStudio workspaceId={WORKSPACE_ID} onClose={NOOP} />
        </AppStudioFrame>
      }
    />
  );
};

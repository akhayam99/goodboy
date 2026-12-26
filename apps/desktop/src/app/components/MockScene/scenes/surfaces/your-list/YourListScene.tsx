import { useEffect, useState } from 'react';
import { YourListStudio } from '../../../../../../features/capture/components/YourListStudio';
import { useAppStore } from '../../../../../../store';
import { useSceneClicks } from '../../audit/useSceneClicks';
import { seedBoardScene, WORKSPACE_ID } from '../../BoardScene';
import { StudioFrame as AppStudioFrame } from '../../../../StudioFrame';
import { StudioFrame as ShellStudioFrame } from '../../StudioFrame';
import { installYourListScene } from './yourListSceneSeed';

type Props = {
  readonly isPenOpen: boolean;
  readonly isLong?: boolean;
};

const NOOP = () => undefined;

const CLICK_MS = 300;
const PEN_LABELS: ReadonlyArray<string> = ['Jot a todo'];
const NO_LABELS: ReadonlyArray<string> = [];

export const YourListScene = ({ isPenOpen, isLong = false }: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    installYourListScene({ isLong });
    seedBoardScene();
    useAppStore.setState({ currentWorkspaceId: WORKSPACE_ID });
    setIsReady(true);
  }, [isLong]);

  useSceneClicks({
    isReady,
    labels: isPenOpen ? PEN_LABELS : NO_LABELS,
    selector: '[data-pen-button]',
    match: 'prefix',
    intervalMs: CLICK_MS,
  });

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

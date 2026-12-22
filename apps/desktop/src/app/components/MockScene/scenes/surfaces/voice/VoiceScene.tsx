import { useEffect, useState } from 'react';
import { VoiceStudio } from '../../../../../../features/voice/components/VoiceStudio';
import { useAppStore } from '../../../../../../store';
import { seedBoardScene, WORKSPACE_ID } from '../../BoardScene';
import { StudioFrame as AppStudioFrame } from '../../../../StudioFrame';
import { StudioFrame as ShellStudioFrame } from '../../StudioFrame';
import { installVoiceScene, type VoiceSceneVariant } from './voiceSceneSeed';

type Props = {
  readonly variant: VoiceSceneVariant;
};

const NOOP = () => undefined;

export const VoiceScene = ({ variant }: Props) => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    seedBoardScene();
    useAppStore.setState({ currentWorkspaceId: WORKSPACE_ID });
    installVoiceScene({ variant });
    setIsReady(true);
  }, [variant]);

  if (!isReady) {
    return null;
  }
  return (
    <ShellStudioFrame
      target={{ place: null, tool: null }}
      columnPlace="voice"
      main={
        <AppStudioFrame kind="voice" onClose={NOOP}>
          <VoiceStudio onClose={NOOP} />
        </AppStudioFrame>
      }
    />
  );
};

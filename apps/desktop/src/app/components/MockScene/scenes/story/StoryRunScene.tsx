import { useEffect, useState } from 'react';
import { NewSessionBridge } from '../../../../../features/session/components/NewSessionBridge';
import { AppFrame } from '../audit/AppFrame';
import { installSceneDatabase } from '../sceneDatabase';
import { SETTLED_MOTION } from '../onboarding/wizardSceneSeed';
import { seedStoryPerson } from './seedStoryPerson';
import { storyIpcAnswer } from './storyIpc';
import { seedStoryWorld } from './storyWorld';

export const StoryRunScene = () => {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    installSceneDatabase({ fallback: storyIpcAnswer });
    seedStoryWorld({ stage: 'asking' });
    seedStoryPerson();
    setIsReady(true);
  }, []);

  if (!isReady) {
    return null;
  }
  return (
    <>
      <style>{SETTLED_MOTION}</style>
      <NewSessionBridge />
      <AppFrame view="session" hasPane hasDraft />
    </>
  );
};

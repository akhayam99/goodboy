import { NewSessionBridge } from '../../../../../features/session/components/NewSessionBridge';
import { AppFrame } from '../audit/AppFrame';
import { SETTLED_MOTION } from '../onboarding/wizardSceneSeed';
import { useStoryStart } from './useStoryStart';

export const StoryStartScene = () => {
  const isReady = useStoryStart();
  if (!isReady) {
    return null;
  }
  return (
    <>
      <style>{SETTLED_MOTION}</style>
      <NewSessionBridge />
      <AppFrame view="story-start" hasPane hasDraft />
    </>
  );
};

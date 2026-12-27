import { useEffect, useState } from 'react';
import { OnboardingWizard } from '../../../../../features/onboarding/OnboardingWizard';
import { ChatView } from '../../../../../features/chat/components/ChatView';
import { useAppStore } from '../../../../../store';
import { sessionById } from '../../../../../store/slices/sessions/sessionIndex';
import { ShellFrame } from '../shellChrome';
import { OPEN_WIZARD_EVENT } from '../../../../../features/onboarding/onboardingSettings';
import {
  SETTLED_MOTION,
  WIZARD_SCENE_AGENTS,
  WIZARD_SCENE_CODE,
  WIZARD_SCENE_WORKSPACES,
  seedWizardScene,
  type WizardSceneAgents,
  type WizardSceneCode,
  type WizardSceneWorkspace,
} from '../onboarding/wizardSceneSeed';
import { sampleScoutRuns } from '../onboarding/sampleScoutRuns';
import { sceneParam } from './sceneParams';

type PickParams<T extends string> = {
  readonly key: string;
  readonly options: ReadonlyArray<T>;
  readonly fallback: T;
};

const pickParam = <T extends string>({ key, options, fallback }: PickParams<T>): T => {
  const value = sceneParam({ key });
  return options.find((option) => option === value) ?? fallback;
};

const FIRST_TASK_STEP = 'first-session';

const readSetup = () => {
  const isFirstTask = sceneParam({ key: 'step' }) === FIRST_TASK_STEP;
  return {
    agents: pickParam<WizardSceneAgents>({
      key: 'agents',
      options: WIZARD_SCENE_AGENTS,
      fallback: 'ready',
    }),
    ws: pickParam<WizardSceneWorkspace>({
      key: 'ws',
      options: WIZARD_SCENE_WORKSPACES,
      fallback: isFirstTask ? 'repo' : 'none',
    }),
    code: pickParam<WizardSceneCode>({
      key: 'code',
      options: WIZARD_SCENE_CODE,
      fallback: 'found',
    }),
    hasLinear: isFirstTask,
    hasGithub: sceneParam({ key: 'github' }) !== 'none',
  };
};

export const OnboardingScene = () => {
  const [setup] = useState(readSetup);
  const [isReady, setIsReady] = useState(false);
  const session = useAppStore((state) => sessionById(state.sessions, state.currentSessionId));

  useEffect(() => {
    seedWizardScene(setup);
    setIsReady(true);
    return () => sampleScoutRuns.cancel();
  }, [setup]);

  useEffect(() => {
    if (isReady) {
      window.dispatchEvent(new CustomEvent(OPEN_WIZARD_EVENT));
    }
  }, [isReady]);

  if (!isReady) {
    return null;
  }
  return (
    <main className="h-screen bg-background text-foreground">
      <style>{SETTLED_MOTION}</style>
      {session === undefined ? null : (
        <ShellFrame session={session} main={<ChatView session={session} />} />
      )}
      <OnboardingWizard />
    </main>
  );
};

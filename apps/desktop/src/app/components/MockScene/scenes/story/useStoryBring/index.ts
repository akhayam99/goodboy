import { useEffect, useRef, useState } from 'react';
import {
  OPEN_WIZARD_EVENT,
  finishWizard,
} from '../../../../../../features/onboarding/onboardingSettings';
import type { AppStore } from '../../../../../../store/store';
import { useAppStore } from '../../../../../../store';
import { seedWizardScene } from '../../onboarding/wizardSceneSeed';
import { landOnRun } from '../landOnRun';
import { storyBringAnswer } from '../storyBringIpc';
import { pasteExampleKey } from '../pasteExampleKey';
import { seedStoryPerson } from '../seedStoryPerson';
import { typeStoryTask } from '../typeStoryTask';

const WIZARD = '[aria-label="Goodboy setup"]';
const LINEAR_FRAME = 'section[aria-label="Connect Linear"]';
const POLL_MS = 80;
const REOPEN_MS = 400;

type SceneStatus = {
  readonly isReady: boolean;
  readonly isLanded: boolean;
};

export const useStoryBring = (): SceneStatus => {
  const [isReady, setIsReady] = useState(false);
  const [isLanded, setIsLanded] = useState(false);
  const isLandedRef = useRef(false);

  useEffect(() => {
    seedWizardScene({
      agents: 'several',
      ws: 'none',
      hasLinear: false,
      answer: ({ command, payload }) =>
        storyBringAnswer({ command, payload, isLanded: isLandedRef.current }),
    });
    const startSessionFromDraft = (async (params) => {
      const picked =
        useAppStore.getState().workspaceOverrides[params.workspaceId]?.defaultProviderId ?? null;
      isLandedRef.current = true;
      const session = await landOnRun({ picked, start: params });
      setIsLanded(true);
      void finishWizard();
      return session;
    }) satisfies AppStore['startSessionFromDraft'];
    seedStoryPerson();
    useAppStore.setState({ startSessionFromDraft });
    setIsReady(true);
  }, []);

  useEffect(() => {
    if (!isReady || isLanded) {
      return;
    }
    const keepOpen = (): void => {
      if (document.querySelector(WIZARD) === null) {
        window.dispatchEvent(new CustomEvent(OPEN_WIZARD_EVENT));
      }
    };
    keepOpen();
    const timer = window.setInterval(keepOpen, REOPEN_MS);
    return () => window.clearInterval(timer);
  }, [isReady, isLanded]);

  useEffect(() => {
    if (!isReady) {
      return;
    }
    const timer = window.setInterval(() => {
      const frame = document.querySelector(LINEAR_FRAME);
      if (frame !== null) {
        pasteExampleKey({ frame });
        return;
      }
      if (typeStoryTask()) {
        window.clearInterval(timer);
      }
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, [isReady]);

  return { isReady, isLanded };
};

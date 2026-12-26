import { useEffect, useRef, useState } from 'react';
import {
  OPEN_WIZARD_EVENT,
  type OpenWizardDetail,
} from '../../../../../../features/onboarding/onboardingSettings';
import { isTypingTarget } from '../../../../../../shared/keyboard/isTypingTarget';
import { seedWizardScene } from '../../onboarding/wizardSceneSeed';
import { useAppStore } from '../../../../../../store';
import { connectStoryTools } from '../connectStoryTools';
import { landOnTasks } from '../landOnTasks';
import { storyBringAnswer } from '../storyBringIpc';
import { STORY_TASK_COUNT } from '../storyTasks';
import { typeExampleKey } from '../typeExampleKey';

const WIZARD = '[aria-label="Goodboy setup"]';
const CONTINUE = `${WIZARD}[data-step="tools"] [data-demo-anchor="setup-continue"]`;
const TOOLS_STEP = `${WIZARD}[data-step="tools"]`;
const OPEN_TOOLS = `${WIZARD}[data-step="first-session"] [data-demo-anchor="setup-open-tools"]`;
const LEAVE = `${WIZARD} header button`;
const LINEAR_CONNECT = `${TOOLS_STEP} button[aria-label="Connect Linear"]`;
const CHOOSE_FOLDER = `${WIZARD}[data-step="workspace"] [data-demo-anchor="setup-choose-folder"]`;
const TASK_ROWS = '[role="option"]';
const TOOLS_SETTLE_MS = 450;
const LINEAR_READY_MS = 700;
const POLL_MS = 80;
const WATCH_MS = 200;
const SETTLE_FRAMES = 2;

type SceneStatus = {
  readonly isReady: boolean;
  readonly isLanded: boolean;
  readonly isListed: boolean;
};

type WaitParams = {
  readonly isDone: () => boolean;
  readonly isCancelled: () => boolean;
};

const waitUntil = ({ isDone, isCancelled }: WaitParams): Promise<boolean> =>
  new Promise((resolve) => {
    const timer = window.setInterval(() => {
      if (isCancelled()) {
        window.clearInterval(timer);
        resolve(false);
        return;
      }
      if (!isDone()) {
        return;
      }
      window.clearInterval(timer);
      resolve(true);
    }, POLL_MS);
  });

const waitFrames = async (): Promise<void> => {
  for (let frame = 0; frame < SETTLE_FRAMES; frame += 1) {
    await new Promise<void>((resolve) => {
      window.requestAnimationFrame(() => resolve());
    });
  }
};

const isListLoaded = (): boolean => document.querySelectorAll(TASK_ROWS).length >= STORY_TASK_COUNT;

const hasLinear = (): boolean =>
  Object.values(useAppStore.getState().workspaceIntegrations)
    .flat()
    .some((binding) => binding.provider === 'linear');

type EnterParams = {
  readonly event: KeyboardEvent;
};

const isPlainEnter = ({ event }: EnterParams): boolean =>
  event.key === 'Enter' &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.altKey &&
  !event.shiftKey &&
  !event.isComposing &&
  !isTypingTarget(event.target) &&
  !(event.target instanceof HTMLButtonElement);

export const useStoryBring = (): SceneStatus => {
  const [isReady, setIsReady] = useState(false);
  const [isLanded, setIsLanded] = useState(false);
  const [isListed, setIsListed] = useState(false);
  const isLandedRef = useRef(false);
  const isLeavingRef = useRef(false);

  useEffect(() => {
    seedWizardScene({
      agents: 'ready',
      ws: 'none',
      hasLinear: false,
      hasGithub: false,
      answer: ({ command, payload }) =>
        storyBringAnswer({ command, payload, isLanded: isLandedRef.current }),
    });
    useAppStore.setState({
      openSessionDraft: () => undefined,
      githubStatus: { mode: 'gh-cli', available: true, user: 'dana-r', scopes: ['repo'] },
    });
    setIsReady(true);
  }, []);

  useEffect(() => {
    if (!isReady) {
      return;
    }
    if (document.querySelector(WIZARD) !== null) {
      return;
    }
    const detail: OpenWizardDetail = { mode: 'full', step: 'agents' };
    window.dispatchEvent(new CustomEvent(OPEN_WIZARD_EVENT, { detail }));
  }, [isReady]);

  useEffect(() => {
    if (!isReady) {
      return;
    }
    let isDisposed = false;
    const choose = async (): Promise<void> => {
      const isShown = await waitUntil({
        isDone: () => document.querySelector(CHOOSE_FOLDER) !== null,
        isCancelled: () => isDisposed,
      });
      if (!isShown) {
        return;
      }
      await waitFrames();
      if (!isDisposed) {
        document.querySelector<HTMLElement>(CHOOSE_FOLDER)?.click();
      }
    };
    void choose();
    return () => {
      isDisposed = true;
    };
  }, [isReady]);

  useEffect(() => {
    if (!isReady) {
      return;
    }
    let isDisposed = false;
    const leave = async (): Promise<void> => {
      const isLoaded = await waitUntil({ isDone: isListLoaded, isCancelled: () => isDisposed });
      if (!isLoaded) {
        return;
      }
      await waitFrames();
      setIsListed(true);
      const button = document.querySelector<HTMLElement>(LEAVE);
      isLeavingRef.current = true;
      button?.click();
    };
    const land = (): void => {
      if (isLandedRef.current) {
        return;
      }
      isLandedRef.current = true;
      landOnTasks();
      setIsLanded(true);
      void leave();
    };
    let isOpeningTools = false;
    const openTools = async (): Promise<void> => {
      if (isOpeningTools) {
        return;
      }
      isOpeningTools = true;
      const isOpen = await waitUntil({
        isDone: () => document.querySelector(TOOLS_STEP) !== null,
        isCancelled: () => isDisposed || isLeavingRef.current,
      });
      isOpeningTools = false;
      if (isOpen) {
        window.setTimeout(connectStoryTools, TOOLS_SETTLE_MS);
      }
    };
    const connectLinear = async (): Promise<void> => {
      const isTyped = await waitUntil({
        isDone: () => typeExampleKey({ root: document }),
        isCancelled: () => isDisposed || isLandedRef.current,
      });
      if (!isTyped) {
        return;
      }
      const isConnected = await waitUntil({
        isDone: hasLinear,
        isCancelled: () => isDisposed || isLandedRef.current,
      });
      if (!isConnected) {
        return;
      }
      window.setTimeout(() => {
        if (isDisposed || isLeavingRef.current) {
          return;
        }
        land();
      }, LINEAR_READY_MS);
    };
    const listeners = new AbortController();
    const options = { capture: true, signal: listeners.signal };
    let wasWizardOpen = false;
    let keyedDialog: HTMLElement | null = null;
    const bindKeys = (): void => {
      const dialog = document.querySelector<HTMLElement>(WIZARD);
      if (dialog === null || dialog === keyedDialog) {
        return;
      }
      keyedDialog = dialog;
      dialog.addEventListener(
        'keydown',
        (event) => {
          if (isLandedRef.current || !isPlainEnter({ event })) {
            return;
          }
          if (document.querySelector(TOOLS_STEP) === null) {
            return;
          }
          event.preventDefault();
          event.stopImmediatePropagation();
          land();
        },
        options,
      );
    };
    const watch = window.setInterval(() => {
      bindKeys();
      if (document.querySelector(WIZARD) !== null) {
        wasWizardOpen = true;
        return;
      }
      if (wasWizardOpen && !isLandedRef.current) {
        isLeavingRef.current = true;
        land();
      }
    }, WATCH_MS);
    bindKeys();
    document.addEventListener(
      'click',
      (event) => {
        if (isLeavingRef.current || !(event.target instanceof Element)) {
          return;
        }
        if (event.target.closest(OPEN_TOOLS) !== null) {
          void openTools();
          return;
        }
        if (event.target.closest(LINEAR_CONNECT) !== null) {
          void connectLinear();
          return;
        }
        if (event.target.closest(CONTINUE) === null && event.target.closest(LEAVE) === null) {
          return;
        }
        event.preventDefault();
        event.stopImmediatePropagation();
        land();
      },
      options,
    );
    return () => {
      isDisposed = true;
      window.clearInterval(watch);
      listeners.abort();
    };
  }, [isReady]);

  return { isReady, isLanded, isListed };
};

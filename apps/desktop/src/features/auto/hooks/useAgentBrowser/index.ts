import { useEffect } from 'react';
import { browserAskOf } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import type { BrowserStep, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { BrowserLend } from '../../../../store/slices/browser-lend/types';
import { selectIsLiveTabOnScreen } from '../../../browser/selectIsLiveTabOnScreen';
import { useHeldStep } from '../useHeldStep';

type Params = {
  readonly sessionId: SessionId;
  readonly delegation: AutoDelegation | null;
};

export type AgentBrowser = Readonly<{
  steps: ReadonlyArray<BrowserStep>;
  lend: BrowserLend | null;
  isOver: boolean;
  isThinking: boolean;
  isShown: boolean;
  isAtSignIn: boolean;
  isAsking: boolean;
  isAtWork: boolean;
}>;

const NO_STEPS: ReadonlyArray<BrowserStep> = [];

export const useAgentBrowser = ({ sessionId, delegation }: Params): AgentBrowser => {
  const tabId =
    delegation === null ? null : (browserAskOf({ request: delegation.request })?.tabId ?? null);
  const agentId = tabId === null ? null : (delegation?.childAgentId ?? null);
  const isSettled = delegation?.state === 'settled';
  const isPaused = delegation?.state === 'paused';
  const steps = useAppStore((state) =>
    agentId === null ? NO_STEPS : (state.browserSteps[agentId] ?? NO_STEPS),
  );
  const told = useAppStore((state) => {
    if (tabId === null || isSettled) {
      return null;
    }
    const held = state.browserLends[sessionId]?.[tabId] ?? null;
    return isPaused && held?.ask == null ? null : held;
  });
  const isOver = isSettled || (isPaused && told === null);
  const lend = useHeldStep({ lend: told, steps });
  useEffect(() => {
    const state = useAppStore.getState();
    if (agentId !== null && state.browserSteps[agentId] === undefined) {
      void state.loadBrowserSteps({ sessionId, agentId });
    }
  }, [sessionId, agentId]);
  const isBusy = lend !== null && (lend.now !== null || lend.ask !== null);
  const isAtSignIn = lend !== null && lend.isAtSignIn;
  const canAct = lend !== null && !isAtSignIn && !lend.isAway;
  const isOnScreen = useAppStore(
    (state) => canAct && tabId !== null && selectIsLiveTabOnScreen({ state, sessionId, tabId }),
  );
  const isShown = steps.length > 0 || isBusy;
  return {
    steps,
    lend,
    isOver,
    isThinking: delegation?.state === 'running' && isOnScreen && !isBusy,
    isShown,
    isAtSignIn,
    isAsking: isAtSignIn || (lend !== null && lend.ask !== null),
    isAtWork: isShown || lend !== null,
  };
};

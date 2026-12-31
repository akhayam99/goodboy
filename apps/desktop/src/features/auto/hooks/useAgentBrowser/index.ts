import { useEffect } from 'react';
import { browserAskOf } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import type { BrowserStep, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { BrowserLend } from '../../../../store/slices/browser-lend/types';

type Params = {
  readonly sessionId: SessionId;
  readonly delegation: AutoDelegation | null;
};

export type AgentBrowser = Readonly<{
  steps: ReadonlyArray<BrowserStep>;
  lend: BrowserLend | null;
  isOver: boolean;
  isShown: boolean;
}>;

const NO_STEPS: ReadonlyArray<BrowserStep> = [];

export const useAgentBrowser = ({ sessionId, delegation }: Params): AgentBrowser => {
  const tabId =
    delegation === null ? null : (browserAskOf({ request: delegation.request })?.tabId ?? null);
  const agentId = tabId === null ? null : (delegation?.childAgentId ?? null);
  const isOver = delegation?.state === 'settled' || delegation?.state === 'paused';
  const steps = useAppStore((state) =>
    agentId === null ? NO_STEPS : (state.browserSteps[agentId] ?? NO_STEPS),
  );
  const lend = useAppStore((state) =>
    tabId === null || isOver ? null : (state.browserLends[sessionId]?.[tabId] ?? null),
  );
  useEffect(() => {
    const state = useAppStore.getState();
    if (agentId !== null && state.browserSteps[agentId] === undefined) {
      void state.loadBrowserSteps({ sessionId, agentId });
    }
  }, [sessionId, agentId]);
  const isBusy = lend !== null && (lend.now !== null || lend.ask !== null);
  return { steps, lend, isOver, isShown: steps.length > 0 || isBusy };
};

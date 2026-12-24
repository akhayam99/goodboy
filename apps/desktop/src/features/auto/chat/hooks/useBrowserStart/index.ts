import { useCallback, useEffect, useState } from 'react';
import type { BrowserAsk } from '@goodboy/core/auto';
import type { SessionId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { NAMES } from '../../../../../shared/utils/names';
import { useAppStore } from '../../../../../store';
import { openSiteTab } from '../../../../browser/openSiteTab';
import { siteTabOf } from '../../../../browser/siteTabOf';
import { currentDelegationDecisionPort } from '../../../delegationDecisionPort';
import { LEAD_NOT_READY } from '../../../LEAD_NOT_READY';
import { browserStartLabelOf } from '../../browserStartWords';

type Params = {
  readonly sessionId: SessionId;
  readonly delegationId: string;
  readonly ask: BrowserAsk | null;
};

export type BrowserStartModel = Readonly<{
  label: string | null;
  isStarting: boolean;
  isWaitingSignIn: boolean;
  isDeclining: boolean;
  error: string | null;
  start: () => void;
  decline: () => Promise<void>;
}>;

export const useBrowserStart = ({ sessionId, delegationId, ask }: Params): BrowserStartModel => {
  const start = useAppStore((state) => {
    const current = state.browserStarts[sessionId];
    return current?.delegationId === delegationId ? current : null;
  });
  const isSignInWanted = useAppStore((state) => {
    if (start?.step !== 'waiting' || start.tabId === null) {
      return false;
    }
    const lend = state.browserLends[sessionId]?.[start.tabId];
    return lend !== undefined && (lend.isAtSignIn || lend.isAway);
  });
  const tabs = useAppStore((state) => state.browserSessionTabs[sessionId]);
  const activeTabId = useAppStore((state) => state.browserActiveTab[sessionId] ?? null);
  const loadTabs = useAppStore((state) => state.loadBrowserSessionTabs);
  const startWork = useAppStore((state) => state.startBrowserWork);
  const cancelStart = useAppStore((state) => state.cancelBrowserStart);
  const [hasTriedTabs, setHasTriedTabs] = useState(false);
  const [isDeclining, setIsDeclining] = useState(false);
  const [declineError, setDeclineError] = useState<string | null>(null);
  const isReadNeeded = ask !== null && tabs === undefined && !hasTriedTabs;

  useEffect(() => {
    if (isReadNeeded) {
      void loadTabs({ sessionId }).finally(() => setHasTriedTabs(true));
    }
  }, [isReadNeeded, loadTabs, sessionId]);

  const labelOf = (): string | null => {
    if (start?.step === 'failed') {
      return NAMES.retry;
    }
    if (ask === null || isReadNeeded) {
      return null;
    }
    return browserStartLabelOf({
      site: ask.site,
      isRestarted: ask.isRestarted,
      hasTab: siteTabOf({ tabs: tabs ?? [], activeTabId, url: ask.url, site: ask.site }) !== null,
    });
  };

  const decline = useCallback(async (): Promise<void> => {
    if (isDeclining) {
      return;
    }
    setIsDeclining(true);
    setDeclineError(null);
    try {
      const port = currentDelegationDecisionPort();
      if (port === null) {
        throw new Error(LEAD_NOT_READY);
      }
      await port({ delegationId, decision: 'decline' });
      cancelStart({ sessionId, delegationId });
    } catch (error) {
      setDeclineError(formatError(error));
    } finally {
      setIsDeclining(false);
    }
  }, [cancelStart, delegationId, isDeclining, sessionId]);

  return {
    label: labelOf(),
    isStarting: start !== null && start.step !== 'failed' && !isSignInWanted,
    isWaitingSignIn: isSignInWanted,
    isDeclining,
    error: declineError ?? start?.error ?? null,
    start: () => {
      if (ask !== null) {
        void startWork({
          sessionId,
          delegationId,
          url: ask.url,
          site: ask.site,
          openTab: openSiteTab,
        });
      }
    },
    decline,
  };
};

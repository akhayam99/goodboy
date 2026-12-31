import { useCallback, useEffect, useState } from 'react';
import type { BrowserAsk } from '@goodboy/core/auto';
import type { SessionId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { NAMES } from '../../../../../shared/utils/names';
import { useAppStore } from '../../../../../store';
import { browserFailureText } from '../../../../browser/browserFailureText';
import { browserHost } from '../../../../browser/browserHost';
import { openLiveTab } from '../../../../browser/openLiveTab';
import { openSiteTab } from '../../../../browser/openSiteTab';
import { siteTabOf } from '../../../../browser/siteTabOf';
import { currentDelegationDecisionPort } from '../../../delegationDecisionPort';
import { LEAD_NOT_READY } from '../../../LEAD_NOT_READY';
import {
  NOT_SECURE,
  startNoteOf,
  STILL_LOADING,
  WAITING_SIGN_IN,
  browserStartLabelOf,
  openedTextOf,
  placeUseLabelOf,
} from '../../browserStartWords';
import { useIsSlow } from '../useIsSlow';
import { useStartCover } from '../useStartCover';

type Params = {
  readonly sessionId: SessionId;
  readonly delegationId: string;
  readonly ask: BrowserAsk | null;
};

export type BrowserStartModel = Readonly<{
  label: string | null;
  isStarting: boolean;
  isReadingAgain: boolean;
  isAlone: boolean;
  note: string | null;
  status: string | null;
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
  const lend = useAppStore((state) => {
    if (start?.step !== 'waiting' || start.tabId === null) {
      return null;
    }
    return state.browserLends[sessionId]?.[start.tabId] ?? null;
  });
  const cover = useStartCover({ sessionId });
  const isCovered = start === null || start.step === 'failed' ? cover.isCovered : start.isCovered;
  const unread = isCovered === null ? cover.failure : null;
  const isSignInWanted = lend?.isAtSignIn === true;
  const isInsecure = lend?.isInsecure === true;
  const place = lend?.place ?? null;
  const tabs = useAppStore((state) => state.browserSessionTabs[sessionId]);
  const activeTabId = useAppStore((state) => state.browserActiveTab[sessionId] ?? null);
  const loadTabs = useAppStore((state) => state.loadBrowserSessionTabs);
  const startWork = useAppStore((state) => state.startBrowserWork);
  const moveStart = useAppStore((state) => state.moveBrowserStart);
  const returnStart = useAppStore((state) => state.returnBrowserStart);
  const cancelStart = useAppStore((state) => state.cancelBrowserStart);
  const [hasTriedTabs, setHasTriedTabs] = useState(false);
  const [isDeclining, setIsDeclining] = useState(false);
  const [loadCount, setLoadCount] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const isLoading =
    (start?.step === 'opening' || start?.step === 'waiting') &&
    !isSignInWanted &&
    !isInsecure &&
    place === null;
  const isSlow = useIsSlow({
    waitKey: isLoading ? `${delegationId}:${start.site}:${loadCount}` : null,
  });
  const isReadNeeded = ask !== null && tabs === undefined && !hasTriedTabs;

  useEffect(() => {
    if (isReadNeeded) {
      void loadTabs({ sessionId }).finally(() => setHasTriedTabs(true));
    }
  }, [isReadNeeded, loadTabs, sessionId]);

  const labelOf = (): string | null => {
    if (isSignInWanted) {
      return null;
    }
    if (place !== null) {
      return placeUseLabelOf({ place });
    }
    if (isInsecure || isSlow || start?.step === 'failed' || unread !== null) {
      return NAMES.retry;
    }
    if (ask === null || isReadNeeded || isCovered === null) {
      return null;
    }
    return browserStartLabelOf({
      site: ask.site,
      isRestarted: ask.isRestarted,
      hasTab: siteTabOf({ tabs: tabs ?? [], activeTabId, url: ask.url, site: ask.site }) !== null,
    });
  };

  const statusOf = (): string | null => {
    if (isSignInWanted) {
      return WAITING_SIGN_IN;
    }
    if (isInsecure) {
      return NOT_SECURE;
    }
    if (place !== null && start !== null) {
      return openedTextOf({ site: start.site, place });
    }
    return isSlow ? STILL_LOADING : null;
  };

  const open = (): void => {
    if (ask !== null && isCovered !== null) {
      void startWork({
        sessionId,
        delegationId,
        url: ask.url,
        site: ask.site,
        by: 'hand',
        isCovered,
        openTab: openSiteTab,
      });
    }
  };

  const goBack = (): void => {
    const tabId = start?.tabId ?? null;
    if (ask === null || tabId === null || isCovered === null) {
      return;
    }
    void returnStart({
      sessionId,
      delegationId,
      url: ask.url,
      site: ask.site,
      by: 'hand',
      isCovered,
      openTab: async ({ url }) => {
        openLiveTab({ sessionId, tabId });
        await browserHost.navigate({ tabId, url });
        return tabId;
      },
    });
  };

  const loadAgain = async (): Promise<void> => {
    setLoadCount((count) => count + 1);
    setActionError(null);
    const tabId = start?.tabId ?? null;
    if (tabId === null) {
      cancelStart({ sessionId, delegationId });
      open();
      return;
    }
    openLiveTab({ sessionId, tabId });
    try {
      await browserHost.reload({ tabId });
    } catch (error) {
      setActionError(browserFailureText({ error }));
    }
  };

  const press = (): void => {
    if (place !== null) {
      void moveStart({ sessionId, delegationId, site: place });
      return;
    }
    if (isCovered === null) {
      cover.readAgain();
      return;
    }
    if (isInsecure) {
      goBack();
      return;
    }
    if (isSlow) {
      void loadAgain();
      return;
    }
    open();
  };

  const decline = useCallback(async (): Promise<void> => {
    if (isDeclining) {
      return;
    }
    setIsDeclining(true);
    setActionError(null);
    try {
      const port = currentDelegationDecisionPort();
      if (port === null) {
        throw new Error(LEAD_NOT_READY);
      }
      cancelStart({ sessionId, delegationId });
      await port({ delegationId, decision: 'decline' });
    } catch (error) {
      setActionError(formatError(error));
    } finally {
      setIsDeclining(false);
    }
  }, [cancelStart, delegationId, isDeclining, sessionId]);

  return {
    label: labelOf(),
    status: statusOf(),
    isAlone: start?.by === 'earlier' && start.step !== 'failed' && statusOf() === null,
    note:
      ask === null || isCovered === null
        ? null
        : startNoteOf({ site: place ?? start?.site ?? ask.site, isCovered }),
    isStarting:
      start !== null && start.step !== 'failed' && start.step !== 'offered' && statusOf() === null,
    isReadingAgain: unread !== null && cover.isReadingAgain,
    isDeclining,
    error: actionError ?? unread ?? start?.error ?? null,
    start: press,
    decline,
  };
};

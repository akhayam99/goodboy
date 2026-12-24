import { useRef } from 'react';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { BrowserTab } from '../../../../store/slices/browser/types';
import type { BrowserLend, LendOutcome } from '../../../../store/slices/browser-lend/types';
import { browserActFailureText } from '../../browserActFailureText';
import { browserLendFailureText } from '../../browserLendFailureText';
import { hasSessionLead } from '../../hasSessionLead';
import { isWebUrl } from '../../isWebUrl';
import type { BrowserLendFacts } from '../../types';
import { useBrowserLends } from '../useBrowserLends';
import { useLendBridge } from '../useLendBridge';

type TabParams = {
  readonly tab: BrowserTab;
};

type ErrorParams = {
  readonly error: unknown;
};

type OutcomeParams = {
  readonly tabKey: string | null;
  readonly outcome: Promise<LendOutcome>;
  readonly failureText?: (params: ErrorParams) => string;
};

type TextParams = {
  readonly text: string | null;
};

type Params = {
  readonly liveSessionId: SessionId;
  readonly hostSessionId: SessionId;
  readonly visitedTabId: string | null;
  readonly isVisiting: boolean;
  readonly shown: BrowserTab | null;
  readonly liveIdOf: (params: TabParams) => string | undefined;
  readonly urlOf: (params: TabParams) => string;
  readonly isAsleep: (params: TabParams) => boolean;
  readonly setError: (params: TextParams) => void;
};

export const useBrowserLendFacts = ({
  liveSessionId,
  hostSessionId,
  visitedTabId,
  isVisiting,
  shown,
  liveIdOf,
  urlOf,
  isAsleep,
  setError,
}: Params): BrowserLendFacts => {
  useBrowserLends({ sessionId: liveSessionId, hostSessionId });
  const isBridgeOn = useLendBridge();
  const ownerLends = useAppStore((state) => state.browserLends[liveSessionId]);
  const hostLends = useAppStore((state) => state.browserLends[hostSessionId]);
  const hasLead = useAppStore((state) =>
    hasSessionLead({ agents: state.sessionPhaseRuns[liveSessionId] }),
  );
  const shownKeyRef = useRef<string | null>(null);
  shownKeyRef.current = shown?.id ?? null;

  const isVisitedTab = ({ tab }: TabParams): boolean => tab.id === visitedTabId;
  const sessionOf = ({ tab }: TabParams): SessionId =>
    isVisitedTab({ tab }) ? liveSessionId : hostSessionId;

  const entryOf = ({ tab }: TabParams): BrowserLend | null => {
    const liveId = liveIdOf({ tab });
    const lends = isVisitedTab({ tab }) ? ownerLends : hostLends;
    return liveId === undefined ? null : (lends?.[liveId] ?? null);
  };

  const canLendTab = ({ tab }: TabParams): boolean =>
    isBridgeOn &&
    hasLead &&
    !isVisiting &&
    liveIdOf({ tab }) !== undefined &&
    !isAsleep({ tab }) &&
    isWebUrl({ url: urlOf({ tab }) });

  const settle = async ({
    outcome,
    tabKey,
    failureText = browserLendFailureText,
  }: OutcomeParams): Promise<void> => {
    setError({ text: null });
    const result = await outcome;
    if (result.kind === 'refused' && shownKeyRef.current === tabKey) {
      setError({ text: failureText({ error: result.error }) });
    }
  };

  return {
    shown: shown === null ? null : entryOf({ tab: shown }),
    canLendShown: shown !== null && canLendTab({ tab: shown }),
    canLendTab,
    isLentTab: ({ tab }) => entryOf({ tab })?.state === 'lent',
    lend: ({ tab }) => {
      const tabId = liveIdOf({ tab });
      if (tabId === undefined || !canLendTab({ tab })) {
        return;
      }
      void settle({
        tabKey: shown?.id ?? null,
        outcome: useAppStore.getState().lendBrowserTab({ tabId, sessionId: sessionOf({ tab }) }),
      });
    },
    takeBack: ({ tab }) => {
      const tabId = liveIdOf({ tab });
      if (tabId === undefined) {
        return;
      }
      void settle({
        tabKey: shown?.id ?? null,
        outcome: useAppStore
          .getState()
          .takeBackBrowserTab({ tabId, sessionId: sessionOf({ tab }) }),
      });
    },
    letAct: ({ tab }) => {
      const tabId = liveIdOf({ tab });
      if (tabId === undefined) {
        return;
      }
      void settle({
        tabKey: shown?.id ?? null,
        outcome: useAppStore.getState().letBrowserTabAct({ tabId, sessionId: sessionOf({ tab }) }),
        failureText: browserActFailureText,
      });
    },
    answer: ({ tab, askId, isAllowed }) => {
      const tabId = liveIdOf({ tab });
      if (tabId === undefined) {
        return;
      }
      void settle({
        tabKey: shown?.id ?? null,
        outcome: useAppStore
          .getState()
          .answerBrowserAsk({ tabId, sessionId: sessionOf({ tab }), askId, isAllowed }),
        failureText: browserActFailureText,
      });
    },
    dismiss: () => {
      const tabId = shown === null ? undefined : liveIdOf({ tab: shown });
      if (shown !== null && tabId !== undefined) {
        useAppStore.getState().dismissBrowserLend({ tabId, sessionId: sessionOf({ tab: shown }) });
      }
    },
  };
};

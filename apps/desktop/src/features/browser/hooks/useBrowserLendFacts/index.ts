import { useRef } from 'react';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { BrowserTab } from '../../../../store/slices/browser/types';
import type { BrowserLend, LendOutcome } from '../../../../store/slices/browser-lend/types';
import { browserActFailureText } from '../../browserActFailureText';
import { browserLendFailureText } from '../../browserLendFailureText';
import { turnTextOf } from '../../lendWords';
import type { BrowserLendFacts, BrowserWorker } from '../../types';
import { useBrowserLends } from '../useBrowserLends';
import { useBrowserWorkers } from '../useBrowserWorkers';

type TabParams = {
  readonly tab: BrowserTab;
};

type ErrorParams = {
  readonly error: unknown;
};

type OutcomeParams = {
  readonly outcome: Promise<LendOutcome>;
  readonly failureText: (params: ErrorParams) => string;
};

type TextParams = {
  readonly text: string | null;
};

type Params = {
  readonly liveSessionId: SessionId;
  readonly hostSessionId: SessionId;
  readonly visitedTabId: string | null;
  readonly shown: BrowserTab | null;
  readonly liveIdOf: (params: TabParams) => string | undefined;
  readonly setError: (params: TextParams) => void;
};

export const useBrowserLendFacts = ({
  liveSessionId,
  hostSessionId,
  visitedTabId,
  shown,
  liveIdOf,
  setError,
}: Params): BrowserLendFacts => {
  useBrowserLends({ sessionId: liveSessionId, hostSessionId });
  const ownerLends = useAppStore((state) => state.browserLends[liveSessionId]);
  const hostLends = useAppStore((state) => state.browserLends[hostSessionId]);
  const ownerWorkers = useBrowserWorkers({ sessionId: liveSessionId, lends: ownerLends });
  const hostWorkers = useBrowserWorkers({ sessionId: hostSessionId, lends: hostLends });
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

  const workerOf = ({ tab }: TabParams): BrowserWorker | null => {
    const liveId = liveIdOf({ tab });
    const workers = isVisitedTab({ tab }) ? ownerWorkers : hostWorkers;
    return liveId === undefined ? null : (workers.get(liveId) ?? null);
  };

  const settle = async ({ outcome, failureText }: OutcomeParams): Promise<void> => {
    const tabKey = shown?.id ?? null;
    setError({ text: null });
    const result = await outcome;
    if (result.kind === 'refused' && shownKeyRef.current === tabKey) {
      setError({ text: failureText({ error: result.error }) });
    }
  };

  return {
    shown: shown === null ? null : entryOf({ tab: shown }),
    shownWorker: shown === null ? null : workerOf({ tab: shown }),
    turnTextOf: ({ tab }) => {
      const lend = entryOf({ tab });
      return lend === null ? null : turnTextOf({ lend, worker: workerOf({ tab }) });
    },
    takeBack: ({ tab }) => {
      const tabId = liveIdOf({ tab });
      if (tabId === undefined) {
        return;
      }
      void settle({
        outcome: useAppStore
          .getState()
          .takeBackBrowserTab({ tabId, sessionId: sessionOf({ tab }), isByHand: true }),
        failureText: browserLendFailureText,
      });
    },
    answer: ({ tab, askId, isAllowed }) => {
      const tabId = liveIdOf({ tab });
      if (tabId === undefined) {
        return;
      }
      void settle({
        outcome: useAppStore
          .getState()
          .answerBrowserAsk({ tabId, sessionId: sessionOf({ tab }), askId, isAllowed }),
        failureText: browserActFailureText,
      });
    },
  };
};

import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { BrowserTab } from '../../../../store/slices/browser/types';
import type { BrowserLend, LendOutcome } from '../../../../store/slices/browser-lend/types';
import { browserLendFailureText } from '../../browserLendFailureText';
import { isWebUrl } from '../../isWebUrl';
import type { BrowserLendFacts } from '../../types';
import { useBrowserLends } from '../useBrowserLends';
import { useLendBridge } from '../useLendBridge';

type TabParams = {
  readonly tab: BrowserTab;
};

type OutcomeParams = {
  readonly outcome: Promise<LendOutcome>;
};

type TextParams = {
  readonly text: string | null;
};

type Params = {
  readonly liveSessionId: SessionId;
  readonly isVisiting: boolean;
  readonly shown: BrowserTab | null;
  readonly liveIdOf: (params: TabParams) => string | undefined;
  readonly urlOf: (params: TabParams) => string;
  readonly isAsleep: (params: TabParams) => boolean;
  readonly setError: (params: TextParams) => void;
};

export const useBrowserLendFacts = ({
  liveSessionId,
  isVisiting,
  shown,
  liveIdOf,
  urlOf,
  isAsleep,
  setError,
}: Params): BrowserLendFacts => {
  useBrowserLends({ sessionId: liveSessionId });
  const isBridgeOn = useLendBridge();
  const lends = useAppStore((state) => state.browserLends[liveSessionId]);

  const entryOf = ({ tab }: TabParams): BrowserLend | null => {
    const liveId = liveIdOf({ tab });
    return liveId === undefined ? null : (lends?.[liveId] ?? null);
  };

  const canLendTab = ({ tab }: TabParams): boolean =>
    isBridgeOn &&
    !isVisiting &&
    liveIdOf({ tab }) !== undefined &&
    !isAsleep({ tab }) &&
    isWebUrl({ url: urlOf({ tab }) });

  const settle = async ({ outcome }: OutcomeParams): Promise<void> => {
    setError({ text: null });
    const result = await outcome;
    if (result.kind === 'refused') {
      setError({ text: browserLendFailureText({ error: result.error }) });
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
        outcome: useAppStore.getState().lendBrowserTab({ tabId, sessionId: liveSessionId }),
      });
    },
    takeBack: ({ tab }) => {
      const tabId = liveIdOf({ tab });
      if (tabId === undefined) {
        return;
      }
      void settle({
        outcome: useAppStore.getState().takeBackBrowserTab({ tabId, sessionId: liveSessionId }),
      });
    },
    dismiss: () => {
      const tabId = shown === null ? undefined : liveIdOf({ tab: shown });
      if (tabId !== undefined) {
        useAppStore.getState().dismissBrowserLend({ tabId, sessionId: liveSessionId });
      }
    },
  };
};

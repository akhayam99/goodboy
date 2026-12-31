import { useAppStore } from '../../store';
import type { BrowserLend, BrowserLendAsk } from '../../store/slices/browser-lend/types';
import { CHECK_STATE } from '../../store/slices/notifications/errorRecovery';
import { browserActFailureText } from './browserActFailureText';
import { BrowserLendAskDetails } from './components/BrowserPane/BrowserLendAskDetails';
import { BrowserLendVerb } from './components/BrowserPane/BrowserLendVerb';
import { SHOW_TAB, askVerbsOf, lendWaitingTextOf } from './lendWords';
import { openLiveTab } from './openLiveTab';
import { selectIsLiveTabOnScreen } from './selectIsLiveTabOnScreen';

type Props = {
  readonly lend: BrowserLend;
  readonly ask: BrowserLendAsk;
};

type AnswerParams = {
  readonly isAllowed: boolean;
};

export const BrowserStepAsk = ({ lend, ask }: Props) => {
  const { sessionId, tabId } = lend;
  const isOnScreen = useAppStore((state) => selectIsLiveTabOnScreen({ state, sessionId, tabId }));
  const verbs = askVerbsOf({ kind: ask.kind });
  const answer = async ({ isAllowed }: AnswerParams): Promise<void> => {
    const { answerBrowserAsk, reportError } = useAppStore.getState();
    const outcome = await answerBrowserAsk({ tabId, sessionId, askId: ask.id, isAllowed });
    if (outcome.kind === 'refused') {
      await reportError({
        recovery: CHECK_STATE,
        title: "Couldn't answer the Scout",
        error: new Error(browserActFailureText({ error: outcome.error })),
        sessionId,
      });
    }
  };
  return (
    <>
      <span className="min-w-0 wrap-anywhere">{lendWaitingTextOf({ lend })}</span>
      <BrowserLendAskDetails ask={ask} />
      <div className="flex min-w-0 flex-wrap items-center gap-tight">
        <BrowserLendVerb
          label={verbs.allow}
          variant="primary"
          onClick={() => void answer({ isAllowed: true })}
        />
        <BrowserLendVerb
          label={verbs.deny}
          variant="secondary"
          onClick={() => void answer({ isAllowed: false })}
        />
        {isOnScreen ? null : (
          <BrowserLendVerb
            label={SHOW_TAB}
            variant="quiet"
            onClick={() => openLiveTab({ sessionId, tabId })}
          />
        )}
      </div>
    </>
  );
};

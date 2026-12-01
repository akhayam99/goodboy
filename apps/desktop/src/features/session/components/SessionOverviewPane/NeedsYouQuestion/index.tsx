import { useEffect, useRef } from 'react';
import { appScrollIntoView } from '@goodboy/ui';
import type { OpenQuestion, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { CHECK_STATE } from '../../../../../store/slices/notifications/errorRecovery';
import { useShowToast } from '../../../../../shared/components/Toast/useShowToast';
import { LiveQuestionCard } from '../../../../context/components/QuestionsTab/LiveQuestionCard';

type Props = {
  readonly sessionId: SessionId;
  readonly question: OpenQuestion;
};

const DISMISS_FAILED = "Couldn't dismiss the question";

const RESTORE_FAILED = "Couldn't restore the question";

const DISMISSED = 'Question dismissed';

const CARD = '[data-question-card]';

export const NeedsYouQuestion = ({ sessionId, question }: Props) => {
  const dismissOpenQuestion = useAppStore((state) => state.dismissOpenQuestion);
  const restoreDismissedOpenQuestion = useAppStore((state) => state.restoreDismissedOpenQuestion);
  const reportError = useAppStore((state) => state.reportError);
  const clearQuestionFocus = useAppStore((state) => state.clearQuestionFocus);
  const isFocusTarget = useAppStore((state) => state.questionFocusTarget === question.id);
  const showToast = useShowToast();
  const tileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isFocusTarget) {
      return;
    }
    const tile = tileRef.current;
    appScrollIntoView({ element: tile, behavior: 'smooth', block: 'center' });
    tile?.querySelector<HTMLElement>(CARD)?.focus({ preventScroll: true });
    clearQuestionFocus();
  }, [clearQuestionFocus, isFocusTarget]);

  const undoDismiss = () => {
    restoreDismissedOpenQuestion(sessionId, question).catch((error: unknown) => {
      void reportError({ recovery: CHECK_STATE, title: RESTORE_FAILED, error, sessionId });
    });
  };

  const dismiss = () => {
    dismissOpenQuestion(sessionId, question)
      .then(() => {
        showToast({
          kind: 'info',
          message: DISMISSED,
          action: { label: 'Undo', onClick: undoDismiss },
        });
      })
      .catch((error: unknown) => {
        void reportError({ recovery: CHECK_STATE, title: DISMISS_FAILED, error, sessionId });
      });
  };

  return (
    <div ref={tileRef} data-needs-you-question={question.id} className="min-w-0">
      <LiveQuestionCard
        question={question}
        sessionId={sessionId}
        variant="compact"
        onDismiss={dismiss}
      />
    </div>
  );
};

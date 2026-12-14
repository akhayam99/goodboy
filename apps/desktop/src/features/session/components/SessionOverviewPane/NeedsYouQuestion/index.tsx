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

export const NeedsYouQuestion = ({ sessionId, question }: Props) => {
  const dismissOpenQuestion = useAppStore((state) => state.dismissOpenQuestion);
  const restoreDismissedOpenQuestion = useAppStore((state) => state.restoreDismissedOpenQuestion);
  const reportError = useAppStore((state) => state.reportError);
  const showToast = useShowToast();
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
    <div data-needs-you-question={question.id} className="min-w-0">
      <LiveQuestionCard
        question={question}
        sessionId={sessionId}
        variant="compact"
        isFramed={false}
        onDismiss={dismiss}
      />
    </div>
  );
};

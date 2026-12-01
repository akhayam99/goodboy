import type { OpenQuestion, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { CHECK_STATE } from '../../../../../store/slices/notifications/errorRecovery';
import { LiveQuestionCard } from '../../../../context/components/QuestionsTab/LiveQuestionCard';

type Props = {
  readonly sessionId: SessionId;
  readonly question: OpenQuestion;
};

const DISMISS_FAILED = "Couldn't dismiss the question";

export const NeedsYouQuestion = ({ sessionId, question }: Props) => {
  const dismissOpenQuestion = useAppStore((state) => state.dismissOpenQuestion);
  const reportError = useAppStore((state) => state.reportError);
  return (
    <div data-needs-you-question={question.id} className="min-w-0">
      <LiveQuestionCard
        question={question}
        sessionId={sessionId}
        variant="compact"
        onDismiss={() => {
          dismissOpenQuestion(sessionId, question).catch((error: unknown) => {
            void reportError({ recovery: CHECK_STATE, title: DISMISS_FAILED, error, sessionId });
          });
        }}
      />
    </div>
  );
};

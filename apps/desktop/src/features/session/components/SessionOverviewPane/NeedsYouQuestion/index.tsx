import { Button } from '@goodboy/ui';
import type { OpenQuestion, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { CHECK_STATE } from '../../../../../store/slices/notifications/errorRecovery';
import { useShowToast } from '../../../../../shared/components/Toast/useShowToast';
import { LiveQuestionCard } from '../../../../context/components/QuestionsTab/LiveQuestionCard';
import { questionParts } from '../../../../context/questionParts';
import { NeedsYouTile } from '../../MoveCard/NeedsYouTile';

type Props = {
  readonly sessionId: SessionId;
  readonly question: OpenQuestion;
  readonly note: string;
  readonly isOpen: boolean;
  readonly isStaged: boolean;
  readonly isGone: boolean;
  readonly isActed: boolean;
  readonly onOpen: () => void;
};

const DISMISS_FAILED = "Couldn't dismiss the question";

const RESTORE_FAILED = "Couldn't restore the question";

const DISMISSED = 'Question dismissed';

const ANSWER = 'Answer';

const CHANGE = 'Change answer';

const STAGED = 'Answered, sends with the rest';

const NOT_ASKED = 'This question no longer waits for you';

export const NeedsYouQuestion = ({
  sessionId,
  question,
  note,
  isOpen,
  isStaged,
  isGone,
  isActed,
  onOpen,
}: Props) => {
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

  if (!isOpen) {
    const { title } = questionParts({ text: question.text });
    const verb = isStaged ? CHANGE : ANSWER;
    const line = isStaged ? STAGED : note;
    return (
      <div data-needs-you-question={question.id} data-needs-you-folded="" className="min-w-0">
        <NeedsYouTile
          moveId={null}
          sentKey={null}
          isPrimary={false}
          title={title}
          meta={isGone ? NOT_ASKED : line}
          actions={
            <Button
              size="sm"
              variant="quiet"
              isFlush
              disabled={isGone}
              aria-expanded={false}
              aria-label={`${verb}: ${title}`}
              className="shrink-0"
              onClick={onOpen}
            >
              {verb}
            </Button>
          }
          below={null}
        />
      </div>
    );
  }
  return (
    <div data-needs-you-question={question.id} inert={isGone} className="min-w-0">
      <LiveQuestionCard
        question={question}
        sessionId={sessionId}
        variant="compact"
        isFramed={false}
        note={isGone && !isActed ? NOT_ASKED : note}
        onDismiss={dismiss}
      />
    </div>
  );
};

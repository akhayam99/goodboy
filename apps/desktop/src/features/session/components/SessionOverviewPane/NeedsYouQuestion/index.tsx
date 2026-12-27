import { Button } from '@goodboy/ui';
import type { OpenQuestion, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { CHECK_STATE } from '../../../../../store/slices/notifications/errorRecovery';
import { useShowToast } from '../../../../../shared/components/Toast/useShowToast';
import { plainText } from '../../../../../shared/utils/plainText';
import { questionParts } from '../../../../context/questionParts';
import { NeedsYouTile } from '../../MoveCard/NeedsYouTile';
import { AnsweredLine } from './AnsweredLine';
import { QuestionTurn } from './QuestionTurn';

type Props = {
  readonly sessionId: SessionId;
  readonly question: OpenQuestion;
  readonly note: string;
  readonly look?: 'page' | 'row';
  readonly headingLevel?: 3 | null;
  readonly isOpen: boolean;
  readonly isGone: boolean;
  readonly isActed: boolean;
  readonly onOpen: () => void;
  readonly onSent: () => void;
};

const DISMISS_FAILED = "Couldn't dismiss the question";

const RESTORE_FAILED = "Couldn't restore the question";

const DISMISSED = 'Question dismissed';

const ANSWER = 'Answer';

const SENDS_SOON = 'sends in a moment';

const NOT_ASKED = 'This question no longer waits for you';

export const NeedsYouQuestion = ({
  sessionId,
  question,
  note,
  look = 'row',
  headingLevel = 3,
  isOpen,
  isGone,
  isActed,
  onOpen,
  onSent,
}: Props) => {
  const dismissOpenQuestion = useAppStore((state) => state.dismissOpenQuestion);
  const restoreDismissedOpenQuestion = useAppStore((state) => state.restoreDismissedOpenQuestion);
  const reportError = useAppStore((state) => state.reportError);
  const showToast = useShowToast();
  const held = useAppStore((state) =>
    state.heldAnswers.find((entry) => entry.questionId === question.id),
  );
  const saved = useAppStore((state) =>
    isGone
      ? state.sessionAnsweredQuestions[sessionId]?.find((entry) => entry.id === question.id)
      : undefined,
  );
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

  if (held !== undefined) {
    return (
      <div data-needs-you-question={question.id} className="min-w-0">
        <AnsweredLine
          question={question}
          answer={held.answer}
          note={SENDS_SOON}
          look={look}
          onUndo={null}
        />
      </div>
    );
  }
  if (saved !== undefined && isActed) {
    return (
      <div data-needs-you-question={question.id} className="min-w-0">
        <AnsweredLine
          question={question}
          answer={saved.userAnswer ?? ''}
          note={null}
          onUndo={null}
        />
      </div>
    );
  }
  if (!isOpen) {
    const title = plainText({ text: questionParts({ text: question.text }).title });
    return (
      <div data-needs-you-question={question.id} data-needs-you-folded="" className="min-w-0">
        <NeedsYouTile
          moveId={null}
          sentKey={null}
          isPrimary={false}
          title={title}
          meta={isGone ? NOT_ASKED : note}
          actions={
            <Button
              size="sm"
              variant="quiet"
              isFlush
              disabled={isGone}
              aria-expanded={false}
              aria-label={`${ANSWER}: ${title}`}
              className="shrink-0"
              onClick={onOpen}
            >
              {ANSWER}
            </Button>
          }
          below={null}
        />
      </div>
    );
  }
  return (
    <div data-needs-you-question={question.id} inert={isGone} className="min-w-0">
      <QuestionTurn
        sessionId={sessionId}
        question={question}
        note={isGone && !isActed ? NOT_ASKED : note}
        isGone={isGone}
        headingLevel={headingLevel}
        onOpen={onOpen}
        onSent={onSent}
        onDismiss={dismiss}
      />
    </div>
  );
};

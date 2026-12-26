import type { OpenQuestion, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { sessionById } from '../../../../store/slices/sessions/sessionIndex';
import { LiveQuestionCard } from '../../../context/questionCardSurfaces';

type Props = {
  readonly question: OpenQuestion;
  readonly sessionId: SessionId;
  readonly isDocked?: boolean;
  readonly look?: 'page' | 'row';
};

export const OpenQuestionRow = ({
  question,
  sessionId,
  isDocked = false,
  look = 'page',
}: Props) => {
  const isArchived = useAppStore(
    (state) => sessionById(state.sessions, sessionId)?.archivedAt != null,
  );
  if (isArchived) {
    return (
      <div
        data-oq-anchor={question.id}
        data-open-question-row={question.id}
        className="min-w-0 rounded-lg bg-subtle px-3 py-2"
      >
        <span className="block truncate text-body text-foreground">{question.text}</span>
      </div>
    );
  }
  return (
    <div data-open-question-row={question.id} className="min-w-0">
      <LiveQuestionCard
        question={question}
        sessionId={sessionId}
        variant="compact"
        isDocked={isDocked}
        look={look}
      />
    </div>
  );
};

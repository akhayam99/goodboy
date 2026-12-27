import { useContext, useEffect } from 'react';
import type { OpenQuestion, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { sessionById } from '../../../../store/slices/sessions/sessionIndex';
import { useAskerNoun } from '../../../../store/hooks/useAskerNoun';
import { useNow } from '../../../../shared/hooks/useNow';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import { cn } from '@goodboy/ui';
import { plainText } from '../../../../shared/utils/plainText';
import { answersShownOf } from '../../../context/answersShownOf';
import { DecisionDeskContext } from '../../../decisions/decisionDeskContext';
import { sayDecision } from '../../../decisions/sayDecision';
import { questionParts } from '../../../context/questionParts';
import { DecisionWaiting } from '../../../decisions/decisionSurfaces';
import { DecisionListContext } from '../../../decisions/decisionListContext';
import { NeedsYouQuestion, questionNoteOf } from '../../../session/questionSurfaces';

type Props = {
  readonly question: OpenQuestion;
  readonly sessionId: SessionId;
  readonly isDocked?: boolean;
  readonly look?: 'page' | 'row';
};

const CLOCK_MS = 30_000;

export const OpenQuestionRow = ({
  question,
  sessionId,
  isDocked = false,
  look = 'page',
}: Props) => {
  const isArchived = useAppStore(
    (state) => sessionById(state.sessions, sessionId)?.archivedAt != null,
  );
  const now = useNow(CLOCK_MS);
  const asker = useAskerNoun({ sessionId, agentId: question.createdByAgentId ?? null });
  const desk = useContext(DecisionDeskContext);
  const list = useContext(DecisionListContext);
  const id = `question:${question.id}`;
  const isOpen = !isDocked || list === null || list.openId === id;
  const isOnItsWay = useAppStore((state) =>
    state.heldAnswers.some((held) => held.questionId === question.id),
  );
  const title = plainText({ text: questionParts({ text: question.text }).title });
  const waitingCount = list?.count ?? 1;
  const choiceCount = answersShownOf({ question }).length;
  const isAsking = isDocked && isOpen && !isOnItsWay && !isArchived;
  useEffect(() => {
    if (desk !== null && isAsking) {
      sayDecision({
        scope: desk.scope,
        id,
        asker: `The ${asker ?? 'agent'} asks`,
        question: title,
        choiceCount,
        waitingCount,
      });
    }
  }, [asker, choiceCount, desk, id, isAsking, title, waitingCount]);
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
  if (!isOpen && !isOnItsWay) {
    return (
      <div data-oq-anchor={question.id} data-open-question-row={question.id} className="min-w-0">
        <DecisionWaiting
          id={id}
          question={title}
          look={look}
          onChoose={() => list?.choose({ id })}
        />
      </div>
    );
  }
  return (
    <div
      data-open-question-row={question.id}
      className={cn('min-w-0', !isOnItsWay && 'rounded-frame bg-subtle px-inset py-default')}
    >
      <NeedsYouQuestion
        sessionId={sessionId}
        question={question}
        note={questionNoteOf({
          asker,
          age: formatAge({ from: question.createdAt, now }),
          project: null,
          isBlocking: question.isBlocking,
        })}
        look={look}
        headingLevel={null}
        isOpen
        isGone={false}
        isActed={false}
        onOpen={() => list?.choose({ id })}
        onSent={() => undefined}
      />
    </div>
  );
};

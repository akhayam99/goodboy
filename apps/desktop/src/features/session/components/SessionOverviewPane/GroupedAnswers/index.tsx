import { useMemo } from 'react';
import type { OpenQuestionId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { useTakeAnswerBack } from '../../../../context/questionCardSurfaces';
import { SENDS_WITH_THE_REST } from '../../../../context/sendsWithTheRest';
import { AnsweredLine } from '../NeedsYouQuestion/AnsweredLine';
import { groupedAnswersOf } from './groupedAnswersOf';

type Props = {
  readonly sessionId: SessionId;
  readonly shownIds: ReadonlyArray<OpenQuestionId>;
};

export const GroupedAnswers = ({ sessionId, shownIds }: Props) => {
  const answered = useAppStore((state) => state.sessionAnsweredQuestions[sessionId]);
  const open = useAppStore((state) => state.sessionOpenQuestions[sessionId]);
  const takeBack = useTakeAnswerBack({ sessionId });
  const waiting = useMemo(() => groupedAnswersOf({ answered, open }), [answered, open]);
  return waiting
    .filter((question) => !shownIds.includes(question.id))
    .map((question) => (
      <div key={question.id} data-needs-you-grouped={question.id} className="min-w-0">
        <AnsweredLine
          question={question}
          answer={question.userAnswer ?? ''}
          note={SENDS_WITH_THE_REST}
          onUndo={
            question.answerClaim === undefined
              ? () => takeBack({ questionIds: [question.id] })
              : null
          }
        />
      </div>
    ));
};

import type { Agent, OpenQuestion, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { useAgentRouting } from '../../../../shared/hooks/useAgentRouting';
import { isQuestionDelegate } from '../../../context/questionDelegate';
import { useTakeAnswerBack } from '../../../context/questionCardSurfaces';
import { SENDS_WITH_THE_REST } from '../../../context/sendsWithTheRest';
import { AnsweredLine, groupedAnswersOf } from '../../../session/questionSurfaces';
import { attributionOf } from '../../utils/attributionOf';
import { AnswerDifferently } from './AnswerDifferently';
import { AnsweredCard } from './AnsweredCard';

type Props = {
  readonly question: OpenQuestion;
  readonly sessionId: SessionId;
};

const NO_AGENTS: ReadonlyArray<Agent> = [];

export const OpenQuestionInlineCard = ({ question, sessionId }: Props) => {
  const answeredBy = useAppStore((state) => {
    if (question.answeredByAgentId == null) {
      return null;
    }
    const agents = state.sessionPhaseRuns?.[sessionId] ?? NO_AGENTS;
    return agents.find((agent) => agent.id === question.answeredByAgentId) ?? null;
  });

  const isWaitingForTheRest = useAppStore((state) =>
    groupedAnswersOf({
      answered: state.sessionAnsweredQuestions[sessionId],
      open: state.sessionOpenQuestions[sessionId],
    }).some(({ id }) => id === question.id),
  );
  const takeBack = useTakeAnswerBack({ sessionId });
  const routing = useAgentRouting({ agent: answeredBy });

  if (question.status !== 'answered') {
    return null;
  }

  if (isWaitingForTheRest) {
    return (
      <div data-oq-anchor={question.id} className="min-w-0">
        <AnsweredLine
          question={question}
          answer={question.userAnswer ?? ''}
          note={SENDS_WITH_THE_REST}
          look="page"
          onUndo={
            question.answerClaim === undefined
              ? () => takeBack({ questionIds: [question.id] })
              : null
          }
        />
      </div>
    );
  }

  const answeredByName =
    answeredBy === null || isQuestionDelegate({ agent: answeredBy }) ? null : answeredBy.name;
  const isAgentAnswer = question.answerSource === 'agent' && answeredBy !== null;
  return (
    <div data-oq-anchor={question.id} className="min-w-0">
      <AnsweredCard
        question={question}
        answeredByName={answeredByName}
        attribution={
          routing === null
            ? null
            : attributionOf({
                provider: routing.provider,
                model: routing.model,
                effort: routing.effort,
              })
        }
        followUp={
          isAgentAnswer ? (
            <AnswerDifferently sessionId={sessionId} questionId={question.id} />
          ) : null
        }
      />
    </div>
  );
};

import type { Agent, OpenQuestion, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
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

  if (question.status !== 'answered') {
    return null;
  }

  const isAgentAnswer = question.answerSource === 'agent' && answeredBy !== null;
  return (
    <div data-oq-anchor={question.id} className="min-w-0">
      <AnsweredCard
        question={question}
        answeredByName={answeredBy?.name ?? null}
        attribution={
          answeredBy === null
            ? null
            : attributionOf({
                provider: answeredBy.providerOverride ?? null,
                model: answeredBy.modelOverride ?? null,
                effort: answeredBy.effort ?? null,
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

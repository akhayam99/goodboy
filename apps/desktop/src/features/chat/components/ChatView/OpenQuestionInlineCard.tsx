import type { Agent, OpenQuestion, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { useAgentRouting } from '../../../../shared/hooks/useAgentRouting';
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

  const routing = useAgentRouting({ agent: answeredBy });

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

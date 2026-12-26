import type { SessionId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';
import { answersInFlight } from './answersInFlight';
import { recordPendingOpenQuestionDelivery } from './pendingOpenQuestionDelivery';
import type { AskingAgentId } from './sendAnswersToSettledAgents';
import { unsentAnswersOf } from './unsentAnswersOf';

type Params = Readonly<{
  sessionId: SessionId;
}>;

export const flagUndeliveredAnswers = ({ set, get }: SliceDeps) => {
  return ({ sessionId }: Params): void => {
    const state = get();
    const open = state.sessionOpenQuestions[sessionId];
    const answered = state.sessionAnsweredQuestions[sessionId];
    if (
      open === undefined ||
      answered === undefined ||
      state.pendingOpenQuestionDeliveries[sessionId] !== undefined ||
      answersInFlight.has({ sessionId })
    ) {
      return;
    }
    const waitingAgents = new Set<AskingAgentId>(
      open.map((question) => question.createdByAgentId ?? null),
    );
    const liveAgents = new Set((state.sessionPhaseRuns[sessionId] ?? []).map((agent) => agent.id));
    const undelivered = answered.filter(
      (question) =>
        question.answerDeliveredAt === undefined &&
        question.userAnswer !== null &&
        question.createdByAgentId != null &&
        liveAgents.has(question.createdByAgentId) &&
        !waitingAgents.has(question.createdByAgentId),
    );
    const pending = unsentAnswersOf({ sessionId, undelivered, state, now: Date.now() });
    if (pending !== null) {
      recordPendingOpenQuestionDelivery({ set, sessionId, pending });
    }
  };
};

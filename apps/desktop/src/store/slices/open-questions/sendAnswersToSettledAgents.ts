import { CHECK_STATE } from '../notifications/errorRecovery';
import type { AgentId, OpenQuestion, SessionId } from '@goodboy/types';
import { markOpenQuestionAnswersDelivered } from '@goodboy/db';
import { wrapOpenQuestionAnswers } from '@goodboy/core/context';
import { tauriDatabase } from '../../../shared/lib/db';
import { isReportedError } from '../notifications/reportedError';
import { throwIfRefused } from '../turn/refusal/throwIfRefused';
import type { SendTurnResult } from '../turn/types';
import { answerFiles } from './answerFiles';
import { answersInFlight } from './answersInFlight';
import type { GetFn } from './types';

export type AskingAgentId = AgentId | null;

type SendAnswersToSettledAgentsParams = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly askingAgentIds: ReadonlySet<AskingAgentId>;
};

type DeliverParams = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly agentId: AskingAgentId;
  readonly questions: ReadonlyArray<OpenQuestion>;
};

const askingAgentOf = (question: OpenQuestion): AskingAgentId => question.createdByAgentId ?? null;

const NOT_STARTED = 'The agent did not start. Your answers are kept.';

const AFTER_START_FAILURE = 'The agent failed after it got your answers';

const FAILED_AFTER_START: SendTurnResult = { blockedOverBudget: false };

const AGENT_PROVENANCE =
  "  Source: an agent answered this on the user's behalf. Treat it as the user's own answer.";

const buildBatchPrompt = (questions: ReadonlyArray<OpenQuestion>): string => {
  const lines = ['Answers to open questions:'];
  for (const question of questions) {
    lines.push(`\n- Q: ${question.text}`);
    lines.push(`  A: ${question.userAnswer ?? ''}`);
    if (question.answerSource === 'agent') {
      lines.push(AGENT_PROVENANCE);
    }
  }
  return lines.join('\n');
};

const deliverToAgent = async ({
  get,
  sessionId,
  agentId,
  questions: candidates,
}: DeliverParams): Promise<void> => {
  const stillAnswered = get().sessionAnsweredQuestions[sessionId] ?? [];
  const questions = candidates.filter((candidate) =>
    stillAnswered.some((answered) => answered.id === candidate.id),
  );
  if (questions.length === 0) {
    return;
  }
  const questionIds = questions.map((question) => question.id);
  const attachments = answerFiles.of({ questionIds });
  let marking: Promise<unknown> | null = null;
  const mark = (): Promise<unknown> => {
    marking ??= markOpenQuestionAnswersDelivered({
      db: tauriDatabase,
      ids: questions.map((question) => question.id),
    }).then(
      () => null,
      (error: unknown) => error,
    );
    return marking;
  };
  const result = await get()
    .sendTurn({
      sessionId,
      content: wrapOpenQuestionAnswers(buildBatchPrompt(questions)),
      agentId: agentId ?? undefined,
      rowOrigin: 'answers',
      ...(attachments.length > 0 && { attachments }),
      onStarted: () => {
        void mark();
      },
    })
    .catch((error: unknown) => {
      if (marking === null) {
        throw error;
      }
      if (!isReportedError(error)) {
        void get().reportError({
          recovery: CHECK_STATE,
          title: AFTER_START_FAILURE,
          error,
          sessionId,
        });
      }
      return FAILED_AFTER_START;
    });
  if (marking === null && result.isLaneQueued !== true && result.isAlreadySent !== true) {
    throwIfRefused({ result });
    throw new Error(NOT_STARTED);
  }
  const failure = await mark();
  if (failure !== null) {
    throw failure;
  }
  answerFiles.clear({ questionIds });
};

export const sendAnswersToSettledAgents = async ({
  get,
  sessionId,
  askingAgentIds,
}: SendAnswersToSettledAgentsParams): Promise<void> => {
  const answered = get().sessionAnsweredQuestions[sessionId] ?? [];
  const failures: unknown[] = [];
  let hasDelivered = false;
  answersInFlight.begin({ sessionId });
  try {
    for (const agentId of askingAgentIds) {
      const stillOpen = get().sessionOpenQuestions[sessionId] ?? [];
      const hasOpenLeft = stillOpen.some((question) => askingAgentOf(question) === agentId);
      if (hasOpenLeft) {
        continue;
      }
      const undelivered = answered.filter(
        (question) =>
          askingAgentOf(question) === agentId &&
          question.answerDeliveredAt === undefined &&
          question.userAnswer !== null,
      );
      if (undelivered.length === 0) {
        continue;
      }
      try {
        await deliverToAgent({ get, sessionId, agentId, questions: undelivered });
        hasDelivered = true;
      } catch (error) {
        failures.push(error);
      }
    }
    if (hasDelivered) {
      await get().loadSessionAnsweredQuestions(sessionId);
    }
  } finally {
    answersInFlight.end({ sessionId });
  }
  const [failure] = failures;
  if (failure !== undefined) {
    throw failure;
  }
};

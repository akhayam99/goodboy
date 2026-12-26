import { CHECK_STATE } from '../notifications/errorRecovery';
import type { AgentId, OpenQuestion, SessionId } from '@goodboy/types';
import {
  markOpenQuestionAnswersDelivered,
  releaseClaimedAnswers,
  claimAnswersForDelivery,
} from '@goodboy/db';
import { wrapOpenQuestionAnswers } from '@goodboy/core/context';
import { tauriDatabase } from '../../../shared/lib/db';
import { windowHolder } from '../../runtime/windowHolder';
import { isReportedError } from '../notifications/reportedError';
import { throwIfRefused } from '../turn/refusal/throwIfRefused';
import { answerFiles } from './answerFiles';
import { answersInFlight } from './answersInFlight';
import { startingAnswers } from './startingAnswers';
import { CLAIM_STALE_MS } from './claimStaleMs';
import type { GetFn } from './types';

export type AskingAgentId = AgentId | null;

type SendAnswersToSettledAgentsParams = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly askingAgentIds: ReadonlySet<AskingAgentId>;
  readonly canTakeOver?: boolean;
  readonly onDecided?: () => void;
};

type DeliverParams = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly agentId: AskingAgentId;
  readonly questions: ReadonlyArray<OpenQuestion>;
  readonly canTakeOver: boolean;
  readonly onDecided: (() => void) | undefined;
};

const askingAgentOf = (question: OpenQuestion): AskingAgentId => question.createdByAgentId ?? null;

const NOT_STARTED = 'The agent did not start. What you answered is kept.';

const AFTER_START_FAILURE = 'The agent failed after it got your answers';

const NOT_RECORDED = "The agent has your answer, but it couldn't be noted";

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
  canTakeOver,
  onDecided,
}: DeliverParams): Promise<void> => {
  const claimedAt = Date.now();
  const by = windowHolder();
  const claimed = await claimAnswersForDelivery({
    db: tauriDatabase,
    ids: candidates.map((question) => question.id),
    by,
    now: claimedAt,
    staleBefore: canTakeOver ? claimedAt : claimedAt - CLAIM_STALE_MS,
  });
  const questions = candidates.filter((candidate) => claimed.includes(candidate.id));
  if (questions.length === 0) {
    return;
  }
  const questionIds = questions.map((question) => question.id);
  const attachments = answerFiles.of({ questionIds });
  const isStarted = startingAnswers.begin({ sessionId });
  onDecided?.();
  let marking: Promise<unknown> | null = null;
  const noteDelivered = (): Promise<unknown> =>
    markOpenQuestionAnswersDelivered({ db: tauriDatabase, ids: questionIds }).then(
      () => null,
      (error: unknown) => error,
    );
  const mark = (): Promise<unknown> => {
    marking ??= noteDelivered().then((failure) => (failure === null ? null : noteDelivered()));
    return marking;
  };
  try {
    const result = await get().sendTurn({
      sessionId,
      content: wrapOpenQuestionAnswers(buildBatchPrompt(questions)),
      agentId: agentId ?? undefined,
      rowOrigin: 'answers',
      ...(attachments.length > 0 && { attachments }),
      onStarted: () => {
        isStarted();
        void mark();
      },
    });
    if (marking === null && result.isLaneQueued !== true && result.isAlreadySent !== true) {
      throwIfRefused({ result });
      throw new Error(NOT_STARTED);
    }
  } catch (error) {
    isStarted();
    if (marking === null) {
      await releaseClaimedAnswers({ db: tauriDatabase, ids: questionIds, by, claimedAt });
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
  }
  isStarted();
  answerFiles.clear({ questionIds });
  const failure = await mark();
  if (failure !== null) {
    void get().reportError({
      recovery: CHECK_STATE,
      title: NOT_RECORDED,
      error: failure,
      sessionId,
    });
  }
};

export const sendAnswersToSettledAgents = async ({
  get,
  sessionId,
  askingAgentIds,
  canTakeOver = false,
  onDecided,
}: SendAnswersToSettledAgentsParams): Promise<void> => {
  const readError = get().sessionQuestionsLoadError[sessionId];
  if (readError !== undefined) {
    throw new Error(readError);
  }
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
        await deliverToAgent({
          get,
          sessionId,
          agentId,
          questions: undelivered,
          canTakeOver,
          onDecided,
        });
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

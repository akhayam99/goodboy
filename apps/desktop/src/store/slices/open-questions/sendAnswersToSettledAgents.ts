import { CHECK_STATE } from '../notifications/errorRecovery';
import type { AgentId, AnswerClaim, OpenQuestion, SessionId } from '@goodboy/types';
import { markOpenQuestionAnswersDelivered, moveAnswer } from '@goodboy/db';
import { wrapOpenQuestionAnswers } from '@goodboy/core/context';
import { formatError } from '@goodboy/ui';
import { announceSessionFact } from '../../../shared/lib/dataChanged/announceSessionFact';
import { tauriDatabase } from '../../../shared/lib/db';
import { isReportedError } from '../notifications/reportedError';
import { throwIfRefused } from '../turn/refusal/throwIfRefused';
import { answerFiles } from './answerFiles';
import { newAnswerClaim } from './newAnswerClaim';
import { startingAnswers } from './startingAnswers';
import type { GetFn } from './types';

export type AskingAgentId = AgentId | null;

type SendAnswersToSettledAgentsParams = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly askingAgentIds: ReadonlySet<AskingAgentId>;
  readonly freeClaims?: ReadonlyArray<AnswerClaim>;
  readonly onDecided?: () => void;
};

type DeliverParams = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly agentId: AskingAgentId;
  readonly questions: ReadonlyArray<OpenQuestion>;
  readonly freeClaims: ReadonlyArray<AnswerClaim>;
  readonly onDecided: (() => void) | undefined;
};

type ClaimParams = {
  readonly questions: ReadonlyArray<OpenQuestion>;
  readonly freeClaims: ReadonlyArray<AnswerClaim>;
  readonly claim: AnswerClaim;
};

const askingAgentOf = (question: OpenQuestion): AskingAgentId => question.createdByAgentId ?? null;

const NO_CLAIMS: ReadonlyArray<AnswerClaim> = [];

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

const claimedOf = async ({
  questions,
  freeClaims,
  claim,
}: ClaimParams): Promise<ReadonlyArray<OpenQuestion>> => {
  const claimed: OpenQuestion[] = [];
  for (const question of questions) {
    const over = question.answerClaim ?? null;
    const isFree = over === null || freeClaims.some((free) => free.by === over.by);
    const move = { to: 'claimed', claim, over } as const;
    if (isFree && (await moveAnswer({ db: tauriDatabase, id: question.id, move }))) {
      claimed.push(question);
    }
  }
  return claimed;
};

const deliverToAgent = async ({
  get,
  sessionId,
  agentId,
  questions: candidates,
  freeClaims,
  onDecided,
}: DeliverParams): Promise<void> => {
  const claim = newAnswerClaim();
  const questions = await claimedOf({ questions: candidates, freeClaims, claim });
  if (questions.length === 0) {
    return;
  }
  const questionIds = questions.map((question) => question.id);
  const attachments = answerFiles.of({ questionIds });
  const isStarted = startingAnswers.begin({ sessionId });
  onDecided?.();
  const tell = async (): Promise<void> => {
    announceSessionFact({ kind: 'open-question', sessionId });
    await get().loadSessionAnsweredQuestions(sessionId);
  };
  const noteDelivered = (): Promise<unknown> =>
    markOpenQuestionAnswersDelivered({ db: tauriDatabase, ids: questionIds }).then(
      () => null,
      (error: unknown) => error,
    );
  const record = async (): Promise<unknown> => {
    const failure = (await noteDelivered()) === null ? null : await noteDelivered();
    await tell();
    return failure;
  };
  let marking: Promise<unknown> | null = null;
  const mark = (): Promise<unknown> => {
    marking ??= record();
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
  } catch (cause) {
    isStarted();
    if (marking === null) {
      const move = { to: 'not-sent', claim, error: formatError(cause) } as const;
      for (const id of questionIds) {
        await moveAnswer({ db: tauriDatabase, id, move });
      }
      await tell();
      throw cause;
    }
    if (!isReportedError(cause)) {
      void get().reportError({
        recovery: CHECK_STATE,
        title: AFTER_START_FAILURE,
        error: cause,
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
  freeClaims = NO_CLAIMS,
  onDecided,
}: SendAnswersToSettledAgentsParams): Promise<void> => {
  const readError = get().sessionQuestionsLoadError[sessionId];
  if (readError !== undefined) {
    throw new Error(readError);
  }
  const answered = get().sessionAnsweredQuestions[sessionId] ?? [];
  const failures: unknown[] = [];
  for (const agentId of askingAgentIds) {
    const stillOpen = get().sessionOpenQuestions[sessionId] ?? [];
    if (stillOpen.some((question) => askingAgentOf(question) === agentId)) {
      continue;
    }
    const undelivered = answered.filter(
      (question) =>
        askingAgentOf(question) === agentId &&
        question.answerDeliveredAt === undefined &&
        question.userAnswer !== null,
    );
    try {
      await deliverToAgent({
        get,
        sessionId,
        agentId,
        questions: undelivered,
        freeClaims,
        onDecided,
      });
    } catch (error) {
      failures.push(error);
    }
  }
  const [failure] = failures;
  if (failure !== undefined) {
    throw failure;
  }
};

import type {
  AgentId,
  AnswerClaim,
  AttachmentInput,
  OpenQuestion,
  SessionId,
} from '@goodboy/types';
import { markOpenQuestionAnswersDelivered, moveAnswer, type AnswerMove } from '@goodboy/db';
import { announceSessionFact } from '../../../shared/lib/dataChanged/announceSessionFact';
import { tauriDatabase } from '../../../shared/lib/db';
import { answerFiles } from './answerFiles';
import { newAnswerClaim } from './newAnswerClaim';
import { startingAnswers } from './startingAnswers';
import type { GetFn } from './types';

type ClaimAnswersParams = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly agentId: AgentId | null;
  readonly questions: ReadonlyArray<OpenQuestion>;
  readonly freeClaims: ReadonlyArray<AnswerClaim>;
};

type ClaimParams = Pick<ClaimAnswersParams, 'questions' | 'freeClaims'> & {
  readonly claim: AnswerClaim;
};

type GiveBackParams = {
  readonly move: 'waiting' | 'not-sent';
  readonly error: string;
};

export type ClaimedAnswers = Readonly<{
  text: string;
  attachments: ReadonlyArray<AttachmentInput>;
  start: () => void;
  giveBack: (params: GiveBackParams) => Promise<void>;
  finish: () => Promise<unknown>;
}>;

const AGENT_PROVENANCE =
  "  Source: an agent answered this on the user's behalf. Treat it as the user's own answer.";

const USER_PROVENANCE = '  Source: the user answered this.';

const LINE_OF_THE_LIST = /\n(?=- Q: | {2}Source: )/g;

const claiming = new Map<string, Promise<unknown>>();

const answersTextOf = ({ questions }: Pick<ClaimParams, 'questions'>): string => {
  const lines = ['Answers to open questions:'];
  const hasAgentAnswer = questions.some((question) => question.answerSource === 'agent');
  for (const question of questions) {
    lines.push(`\n- Q: ${question.text.replace(/\s+/g, ' ')}`);
    lines.push(`  A: ${(question.userAnswer ?? '').replace(LINE_OF_THE_LIST, '\n    ')}`);
    if (hasAgentAnswer) {
      lines.push(question.answerSource === 'agent' ? AGENT_PROVENANCE : USER_PROVENANCE);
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

export const claimAnswers = async ({
  get,
  sessionId,
  agentId,
  questions: candidates,
  freeClaims,
}: ClaimAnswersParams): Promise<ClaimedAnswers | null> => {
  const claim = newAnswerClaim();
  const key = `${sessionId}:${agentId ?? ''}`;
  const before = claiming.get(key) ?? Promise.resolve();
  const claimNow = (): Promise<ReadonlyArray<OpenQuestion>> =>
    claimedOf({ questions: candidates, freeClaims, claim });
  const mine = before.then(claimNow, claimNow);
  claiming.set(key, mine);
  const questions = await mine.finally(() => {
    if (claiming.get(key) === mine) {
      claiming.delete(key);
    }
  });
  if (questions.length === 0) {
    return null;
  }
  const questionIds = questions.map((question) => question.id);
  const isStarted = startingAnswers.begin({ sessionId });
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
  return {
    text: answersTextOf({ questions }),
    attachments: answerFiles.of({ questionIds }),
    start: () => {
      isStarted();
      void mark();
    },
    giveBack: async ({ move: to, error }) => {
      isStarted();
      const move: AnswerMove = to === 'waiting' ? { to, claim } : { to, claim, error };
      for (const id of questionIds) {
        await moveAnswer({ db: tauriDatabase, id, move });
      }
      await tell();
    },
    finish: async () => {
      isStarted();
      answerFiles.clear({ questionIds });
      return mark();
    },
  };
};

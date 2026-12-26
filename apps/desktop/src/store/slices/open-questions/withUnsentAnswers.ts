import type { OpenQuestion, SessionId } from '@goodboy/types';
import type { AppState } from '../../types';
import { isClaimDead } from './isClaimDead';
import type { PendingOpenQuestionDelivery } from './state';

type UnsentState = Pick<AppState, 'pendingOpenQuestionDeliveries'> &
  Partial<Pick<AppState, 'windowPresence' | 'isPresenceKnown'>>;

type Params = {
  readonly state: UnsentState;
  readonly sessionIds: ReadonlyArray<SessionId>;
  readonly undelivered: ReadonlyArray<OpenQuestion>;
  readonly now: number;
};

type EntryParams = {
  readonly answers: ReadonlyArray<OpenQuestion>;
};

const NEVER_ARRIVED = 'These answers were saved but never reached the agent.';

const unsentEntryOf = ({ answers }: EntryParams): PendingOpenQuestionDelivery => ({
  attemptId: `unsent:${answers.map((question) => question.id).join(',')}`,
  pairs: answers.map((question) => ({
    id: question.id,
    text: question.text,
    answer: question.userAnswer ?? '',
  })),
  askingAgentIds: [...new Set(answers.map((question) => question.createdByAgentId ?? null))],
  deadClaims: answers.flatMap((question) => question.answerClaim ?? []),
  error: answers.flatMap((question) => question.answerError ?? []).at(-1) ?? NEVER_ARRIVED,
});

export const withUnsentAnswers = ({
  state,
  sessionIds,
  undelivered,
  now,
}: Params): AppState['pendingOpenQuestionDeliveries'] => {
  const read = new Set<string>(sessionIds);
  const kept = Object.entries(state.pendingOpenQuestionDeliveries).filter(([id]) => !read.has(id));
  const found = sessionIds.flatMap((sessionId) => {
    const answers = undelivered.filter(
      (question) =>
        question.sessionId === sessionId &&
        (question.answerClaim === undefined ||
          isClaimDead({ claim: question.answerClaim, state, now })),
    );
    return answers.length === 0 ? [] : [[sessionId, unsentEntryOf({ answers })] as const];
  });
  return Object.fromEntries([...kept, ...found]);
};

import type { OpenQuestion, SessionId } from '@goodboy/types';
import type { AppState } from '../../types';
import { isClaimDead } from './isClaimDead';
import type { PendingOpenQuestionDelivery } from './state';

type Params = {
  readonly sessionId: SessionId;
  readonly undelivered: ReadonlyArray<OpenQuestion>;
  readonly state: Partial<Pick<AppState, 'windowPresence'>>;
  readonly now: number;
};

const NOT_DELIVERED = 'These answers were saved but never reached the agent.';

export const unsentAnswersOf = ({
  sessionId,
  undelivered,
  state,
  now,
}: Params): PendingOpenQuestionDelivery | null => {
  const unsent = undelivered.filter((question) => isClaimDead({ question, state, now }));
  return unsent.length === 0
    ? null
    : {
        attemptId: `load:${sessionId}`,
        pairs: unsent.map((question) => ({
          id: question.id,
          text: question.text,
          answer: question.userAnswer ?? '',
        })),
        askingAgentIds: [...new Set(unsent.map((question) => question.createdByAgentId ?? null))],
        error: NOT_DELIVERED,
      };
};

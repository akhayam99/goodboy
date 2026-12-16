import type { SessionId } from '@goodboy/types';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import type { AppStore } from '../../../store/store';
import type { Answer } from '../answer';
import { answerOf } from './answerOf';
import { openSessionsOf } from './openSessionsOf';
import { spendOf } from './spendOf';
import { usdOf } from './usdOf';

type Params = {
  readonly state: AppStore;
  readonly sessionId: SessionId | null;
  readonly now: number;
};

export const budgetAnswerOf = ({ state, sessionId, now }: Params): Answer => {
  const session = sessionId === null ? undefined : sessionById(state.sessions, sessionId);
  if (session !== undefined) {
    const { spent, limit } = spendOf({ state, sessionId: session.id });
    const spentText = usdOf({ amount: spent });
    return answerOf({
      headline:
        limit === null
          ? `${spentText} spent, no limit set`
          : `${spentText} of ${usdOf({ amount: limit })} spent`,
      now,
      facts: [
        { label: 'Session', value: session.goal },
        ...(limit === null
          ? []
          : [{ label: 'Left', value: usdOf({ amount: Math.max(0, limit - spent) }) }]),
      ],
      target: { kind: 'session', sessionId: session.id },
    });
  }
  const spends = openSessionsOf({ state })
    .map((open) => ({ session: open, spent: spendOf({ state, sessionId: open.id }).spent }))
    .filter((item) => item.spent > 0)
    .sort((a, b) => b.spent - a.spent);
  const total = spends.reduce((sum, item) => sum + item.spent, 0);
  return answerOf({
    headline: `${usdOf({ amount: total })} spent on open sessions`,
    now,
    items: spends.map((item) => ({
      key: item.session.id,
      label: item.session.goal,
      detail: usdOf({ amount: item.spent }),
      target: { kind: 'session', sessionId: item.session.id },
    })),
  });
};

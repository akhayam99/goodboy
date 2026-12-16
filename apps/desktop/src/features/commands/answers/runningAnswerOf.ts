import type { AppStore } from '../../../store/store';
import { countNoun } from '../../../shared/utils/countNoun';
import type { Answer } from '../answer';
import { answerOf } from './answerOf';
import { openSessionsOf } from './openSessionsOf';
import { runningAgentsOf } from './runningAgentsOf';
import { spendOf } from './spendOf';
import { usdOf } from './usdOf';

type Params = {
  readonly state: AppStore;
  readonly now: number;
};

export const runningAnswerOf = ({ state, now }: Params): Answer => {
  const running = openSessionsOf({ state }).flatMap((session) => {
    const agents = runningAgentsOf({ state, sessionId: session.id });
    return agents.length === 0
      ? []
      : [{ session, agents, spend: spendOf({ state, sessionId: session.id }) }];
  });
  if (running.length === 0) {
    return answerOf({ headline: 'No agent is running', now });
  }
  const agentCount = running.reduce((sum, item) => sum + item.agents.length, 0);
  const capped = running.filter((item) => item.spend.limit !== null);
  const left = capped.reduce(
    (sum, item) => sum + Math.max(0, (item.spend.limit ?? 0) - item.spend.spent),
    0,
  );
  const spent = running.reduce((sum, item) => sum + item.spend.spent, 0);
  const agents = countNoun({ count: agentCount, one: 'agent' });
  const sessions = countNoun({ count: running.length, one: 'session' });
  return answerOf({
    headline: `${agents} running in ${sessions}`,
    now,
    facts: [
      { label: 'Spent so far', value: usdOf({ amount: spent }) },
      {
        label: 'Budget left',
        value: capped.length === 0 ? 'No limit set' : usdOf({ amount: left }),
      },
    ],
    target: { kind: 'place', place: 'board' },
    items: running.map((item) => ({
      key: item.session.id,
      label: item.session.goal,
      detail: item.agents.map((agent) => agent.name).join(', '),
      target: { kind: 'session', sessionId: item.session.id },
    })),
  });
};

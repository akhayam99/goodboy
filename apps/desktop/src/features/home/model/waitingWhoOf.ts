import type { AppState } from '../../../store/types';
import { EMPTY_ARRAY } from '../../../store';
import { decodeAuthRequiredMessage } from '../../chat/turn';
import { AGENT_KIND_META, classifyAgent } from '../../session/agent-kind';
import type { WaitingItem } from './waitingOf';

type Params = {
  readonly state: AppState;
  readonly item: WaitingItem;
};

const AN_AGENT = 'An agent';

const ANSWER_NOT_SENT = 'Answer not sent';

const askerNounOf = ({ state, item }: Params): string => {
  const agents = state.sessionPhaseRuns[item.sessionId] ?? EMPTY_ARRAY;
  const question = (state.sessionOpenQuestions[item.sessionId] ?? EMPTY_ARRAY).find(
    (entry) => entry.id === item.questionId,
  );
  const asker =
    item.reason === 'needs-approval'
      ? agents.find((agent) => state.agentTurnState[agent.id]?.kind === 'blocked')
      : agents.find((agent) => agent.id === question?.createdByAgentId);
  return asker === undefined
    ? AN_AGENT
    : AGENT_KIND_META[
        classifyAgent({ agent: asker, override: state.agentKindOverride[asker.id] ?? null })
      ].noun;
};

const isSignInWait = ({ state, item }: Params): boolean => {
  const blocked = (state.sessionPhaseRuns[item.sessionId] ?? EMPTY_ARRAY).find(
    (agent) => state.agentTurnState[agent.id]?.kind === 'blocked',
  );
  const last = blocked === undefined ? undefined : state.transcripts[blocked.id]?.at(-1);
  return last?.kind === 'error' && decodeAuthRequiredMessage(last.message) !== null;
};

export const waitingWhoOf = ({ state, item }: Params): string => {
  const isUnsent =
    item.questionId === null && state.pendingOpenQuestionDeliveries[item.sessionId] !== undefined;
  if (item.reason === 'open-question' && isUnsent) {
    return ANSWER_NOT_SENT;
  }
  if (item.reason === 'open-question') {
    return `${askerNounOf({ state, item })} asks`;
  }
  if (item.reason === 'needs-approval') {
    const what = isSignInWait({ state, item }) ? 'a sign in' : 'a command';
    return `${askerNounOf({ state, item })}, ${what}`;
  }
  return item.headline;
};

import type { AppState } from '../../../store/types';
import { EMPTY_ARRAY } from '../../../store';
import { AGENT_KIND_META, classifyAgent } from '../../session/agent-kind';
import type { WaitingItem } from './waitingOf';

type Params = {
  readonly state: AppState;
  readonly item: WaitingItem;
};

const AN_AGENT = 'An agent';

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

export const waitingWhoOf = ({ state, item }: Params): string => {
  if (item.reason === 'open-question') {
    return `${askerNounOf({ state, item })} asks`;
  }
  if (item.reason === 'needs-approval') {
    return `${askerNounOf({ state, item })}, a command`;
  }
  return item.headline;
};

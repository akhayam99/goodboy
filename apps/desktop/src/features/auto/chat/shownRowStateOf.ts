import { agentRowStateOf, type AgentRowState } from './agentRowStateOf';
import type { DelegationCardModel } from './delegationCardOf';

type Params = {
  readonly card: DelegationCardModel;
  readonly isNotOk: boolean;
};

export const shownRowStateOf = ({ card, isNotOk }: Params): AgentRowState => {
  const state = agentRowStateOf({ card });
  return state === 'done' && isNotOk ? 'failed' : state;
};

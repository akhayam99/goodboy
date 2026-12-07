import type { AgentCardLines } from './agentCardOf';
import type { AgentRowState } from './agentRowStateOf';
import type { DelegationCardModel } from './delegationCardOf';

type Params = {
  readonly card: DelegationCardModel;
  readonly lines: AgentCardLines;
  readonly state: AgentRowState;
  readonly name: string;
};

export const agentRowLineOf = ({ card, lines, state, name }: Params): string => {
  const said = lines.said;
  if (said === null || said === '') {
    return name;
  }
  if (state === 'done') {
    return said;
  }
  if (state === 'failed' || state === 'stopped' || state === 'needsYou') {
    return card.result === null ? name : `${card.status.word}: ${said}`;
  }
  return name;
};

import type { AgentCardLines } from './agentCardOf';
import type { AgentRowState } from './agentRowStateOf';
import type { DelegationCardModel } from './delegationCardOf';
import { plainTextOf } from './plainTextOf';

type Params = {
  readonly card: DelegationCardModel;
  readonly lines: AgentCardLines;
  readonly state: AgentRowState;
  readonly name: string;
};

type ChecksParams = {
  readonly card: DelegationCardModel;
};

const failedChecksOf = ({ card }: ChecksParams): string | null => {
  const names = (card.result?.checks ?? [])
    .filter((check) => check.status === 'fail')
    .map((check) => check.name);
  return names.length === 0 ? null : `${names.join(', ')} failed`;
};

export const agentRowLineOf = ({ card, lines, state, name }: Params): string => {
  const said = plainTextOf({ text: lines.said });
  if (state === 'done') {
    return said ?? name;
  }
  if (state !== 'failed' && state !== 'stopped' && state !== 'needsYou') {
    return name;
  }
  if (card.result === null) {
    return name;
  }
  const reason = said ?? plainTextOf({ text: lines.needs }) ?? failedChecksOf({ card });
  return reason === null ? name : `${card.status.word}: ${reason}`;
};

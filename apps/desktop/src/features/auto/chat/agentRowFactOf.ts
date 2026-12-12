import type { AgentCardLines } from './agentCardOf';
import type { AgentRowState } from './agentRowStateOf';
import type { DelegationCardModel } from './delegationCardOf';
import { plainTextOf } from './plainTextOf';

type Params = {
  readonly card: DelegationCardModel;
  readonly lines: AgentCardLines;
  readonly state: AgentRowState;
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

export const agentRowFactOf = ({ card, lines, state }: Params): string | null => {
  if (state !== 'done' && state !== 'failed' && state !== 'stopped' && state !== 'needsYou') {
    return null;
  }
  const said = plainTextOf({ text: lines.said });
  if (said !== null || state === 'done') {
    return said;
  }
  return plainTextOf({ text: lines.needs }) ?? failedChecksOf({ card });
};

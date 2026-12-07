import type { AgentCardLines } from './agentCardOf';
import type { AgentRowState } from './agentRowStateOf';
import type { DelegationCardModel } from './delegationCardOf';

type Params = {
  readonly card: DelegationCardModel;
  readonly lines: AgentCardLines;
  readonly state: AgentRowState;
  readonly name: string;
};

type TextParams = {
  readonly text: string | null;
};

const MARKER = /<<[^>]*>>/g;
const PAIR = /\b[a-z][a-z_-]*="[^"]*"/g;
const BLANKS = /\s+/g;

const plainTextOf = ({ text }: TextParams): string | null => {
  if (text === null) {
    return null;
  }
  const plain = text.replace(MARKER, ' ').replace(PAIR, ' ').replace(BLANKS, ' ').trim();
  return plain === '' ? null : plain;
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

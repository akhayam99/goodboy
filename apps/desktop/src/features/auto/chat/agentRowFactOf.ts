import type { DisplayPlace } from '../displayTextOf';
import { displayTextOf } from '../displayTextOf';
import type { AgentCardLines } from './agentCardOf';
import type { AgentRowState } from './agentRowStateOf';
import type { DelegationCardModel } from './delegationCardOf';
import { plainTextOf } from './plainTextOf';

type Params = {
  readonly card: DelegationCardModel;
  readonly lines: AgentCardLines;
  readonly state: AgentRowState;
  readonly places: ReadonlyArray<DisplayPlace>;
  readonly handoff: string | null;
};

type ChecksParams = {
  readonly card: DelegationCardModel;
};

type ShownParams = {
  readonly text: string | null;
  readonly places: ReadonlyArray<DisplayPlace>;
};

const failedChecksOf = ({ card }: ChecksParams): string | null => {
  const names = (card.result?.checks ?? [])
    .filter((check) => check.status === 'fail')
    .map((check) => check.name);
  return names.length === 0 ? null : `${names.join(', ')} failed`;
};

const displayedFactOf = ({ text, places }: ShownParams): string | null => {
  if (text === null) {
    return null;
  }
  const shown = displayTextOf({ text, places });
  return shown === '' ? null : shown;
};

export const agentRowFactOf = ({ card, lines, state, places, handoff }: Params): string | null => {
  if (state === 'retried' || state === 'leadHandling') {
    return handoff;
  }
  if (state !== 'done' && state !== 'failed' && state !== 'stopped' && state !== 'needsYou') {
    return null;
  }
  const said = plainTextOf({ text: lines.said });
  if (said !== null || state === 'done') {
    return displayedFactOf({ text: said, places });
  }
  const needs = plainTextOf({ text: lines.needs }) ?? failedChecksOf({ card });
  return displayedFactOf({ text: needs, places });
};

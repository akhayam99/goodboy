import type { AgentRowState } from './agentRowStateOf';
import type { PublishRow } from './publishRowsOf';

type Params = {
  readonly states: ReadonlyArray<AgentRowState>;
  readonly publishRows: ReadonlyArray<PublishRow>;
  readonly isAsking: boolean;
};

const OVER: ReadonlySet<AgentRowState> = new Set<AgentRowState>(['done', 'stopped', 'retried']);

export const isGroupFoldableOf = ({ states, publishRows, isAsking }: Params): boolean =>
  !isAsking &&
  states.length > 0 &&
  states.every((state) => OVER.has(state)) &&
  publishRows.every((row) => row.line.state === 'pushed' || row.line.state === 'declined');

import type { AgentEventPart } from './agentEventTypes';
import type { RunGraphRow } from './runGraphTypes';

type Params = {
  readonly row: RunGraphRow;
};

export const agentPartOf = ({ row }: Params): AgentEventPart => ({
  kind: 'agent',
  noun: row.noun,
  number: row.number,
  rowKey: row.key,
  agentId: row.agentId,
});

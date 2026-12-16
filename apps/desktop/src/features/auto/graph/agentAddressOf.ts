import type { AgentId } from '@goodboy/types';
import { addressLabelOf } from './addressLabelOf';
import type { RunGraph } from './runGraphTypes';

export type AgentAddress = Readonly<{
  agentId: AgentId;
  rowKey: string;
  number: string;
  noun: string;
  label: string;
}>;

type Params = {
  readonly graph: RunGraph;
  readonly agentId: AgentId;
};

export const agentAddressOf = ({ graph, agentId }: Params): AgentAddress | null => {
  const rowKey = graph.rowKeyByAgentId.get(agentId);
  const row = rowKey === undefined ? undefined : graph.rowByKey.get(rowKey);
  if (row === undefined) {
    return null;
  }
  return {
    agentId,
    rowKey: row.key,
    number: row.number,
    noun: row.noun,
    label: addressLabelOf({ noun: row.noun, number: row.number }),
  };
};

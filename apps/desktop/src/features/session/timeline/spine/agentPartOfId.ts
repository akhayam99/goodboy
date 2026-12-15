import { brandId, type AgentId } from '@goodboy/types';
import type { SpinePart } from '../sessionSpineTypes';
import type { SpineContext } from './spineContext';

type Params = {
  readonly agentId: string;
  readonly context: SpineContext;
  readonly isSubject: boolean;
};

export const agentPartOfId = ({ agentId, context, isSubject }: Params): SpinePart | null => {
  const runId = context.runIdByAgentId.get(agentId);
  const lead = runId === undefined ? undefined : context.leadByRunId.get(runId);
  if (lead !== undefined) {
    if (lead.view.tree.rootAgentId === agentId) {
      return { kind: 'agent', label: 'Lead', role: 'lead', agentId, isSubject };
    }
    const rowKey = lead.graph.rowKeyByAgentId.get(brandId<AgentId>({ value: agentId }));
    const row = rowKey === undefined ? undefined : lead.graph.rowByKey.get(rowKey);
    if (row !== undefined) {
      return {
        kind: 'agent',
        label: `${row.noun} ${row.number}`,
        role: row.role,
        agentId,
        isSubject,
      };
    }
  }
  const name = context.nameByAgentId.get(agentId);
  if (name === undefined) {
    return null;
  }
  return {
    kind: 'agent',
    label: name,
    role: context.kindByAgentId.get(agentId) ?? null,
    agentId,
    isSubject,
  };
};

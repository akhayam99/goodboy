import type { AutoDelegation } from '@goodboy/db';
import type { AgentId } from '@goodboy/types';
import { delegationResultOf } from '../chat/delegationResultOf';
import { agentPartOf } from './agentPartOf';
import type { AgentEvent } from './agentEventTypes';
import { leadPartOf } from './leadPartOf';
import { requestIndexOf } from './requestIndexOf';
import type { RunGraphRow } from './runGraphTypes';

type Params = {
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly rowByDelegationId: ReadonlyMap<string, RunGraphRow>;
  readonly boundaries: ReadonlyArray<number>;
  readonly leadAgentId: AgentId;
};

type BackParams = {
  readonly earlier: AutoDelegation;
};

const wasSentBack = ({ earlier }: BackParams): boolean => {
  if (earlier.outcome !== null && earlier.outcome !== 'completed') {
    return true;
  }
  return delegationResultOf({ result: earlier.result })?.envelope?.verdict === 'not_ok';
};

export const retryEventsOf = ({
  delegations,
  rowByDelegationId,
  boundaries,
  leadAgentId,
}: Params): ReadonlyArray<AgentEvent> => {
  const byId = new Map(delegations.map((delegation) => [delegation.id, delegation]));
  return delegations.flatMap((delegation): ReadonlyArray<AgentEvent> => {
    const earlier = delegation.retryOf === null ? undefined : byId.get(delegation.retryOf);
    const row = rowByDelegationId.get(delegation.id);
    if (earlier === undefined || row === undefined) {
      return [];
    }
    const isBack = wasSentBack({ earlier });
    return [
      {
        key: `${row.key}:${isBack ? 'sent_back' : 'continued'}:${delegation.id}`,
        kind: isBack ? 'sent_back' : 'continued',
        atMs: delegation.createdAt,
        tone: isBack ? 'warn' : 'neutral',
        requestIndex: requestIndexOf({ boundaries, at: delegation.createdAt }),
        subjectKey: row.key,
        subjectAgentId: row.agentId,
        otherAgentIds: [leadAgentId],
        parts: [
          leadPartOf({ agentId: leadAgentId }),
          { kind: 'text', text: isBack ? 'sent' : 'continued with' },
          agentPartOf({ row }),
          { kind: 'text', text: isBack ? 'back' : 'after its result' },
        ],
        detail: null,
      },
    ];
  });
};

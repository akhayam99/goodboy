import type { AutoArtifactLedgerRow } from '@goodboy/db';
import { agentPartOf } from './agentPartOf';
import type { AgentEvent } from './agentEventTypes';
import { requestIndexOf } from './requestIndexOf';
import type { RunGraphRow } from './runGraphTypes';

type Params = {
  readonly artifacts: ReadonlyArray<AutoArtifactLedgerRow>;
  readonly rowByDelegationId: ReadonlyMap<string, RunGraphRow>;
  readonly boundaries: ReadonlyArray<number>;
};

export const artifactEventsOf = ({
  artifacts,
  rowByDelegationId,
  boundaries,
}: Params): ReadonlyArray<AgentEvent> =>
  artifacts.flatMap((entry): ReadonlyArray<AgentEvent> => {
    const { artifact } = entry;
    const row = rowByDelegationId.get(artifact.ownerDelegationId);
    if (row === undefined || (artifact.kind !== 'plan' && artifact.kind !== 'report')) {
      return [];
    }
    const base = {
      subjectKey: row.key,
      subjectAgentId: row.agentId,
      otherAgentIds: [],
      detail: { kind: 'artifact', title: entry.title, revision: entry.revision },
    } as const;
    const wrote: AgentEvent = {
      ...base,
      key: `${row.key}:${artifact.kind}:${artifact.artifactId}`,
      kind: artifact.kind === 'plan' ? 'plan_written' : 'report_written',
      atMs: artifact.createdAt,
      tone: artifact.kind === 'plan' ? 'neutral' : 'ok',
      requestIndex: requestIndexOf({ boundaries, at: artifact.createdAt }),
      parts: [
        agentPartOf({ row }),
        { kind: 'text', text: artifact.kind === 'plan' ? 'wrote a plan' : 'wrote a report' },
      ],
    };
    if (artifact.kind !== 'plan' || artifact.approvalState !== 'approved') {
      return [wrote];
    }
    const approved: AgentEvent = {
      ...base,
      key: `${row.key}:plan_approved:${artifact.artifactId}`,
      kind: 'plan_approved',
      atMs: entry.updatedAt,
      tone: 'ok',
      requestIndex: requestIndexOf({ boundaries, at: entry.updatedAt }),
      parts: [
        {
          kind: 'text',
          text: `You approved Plan v${artifact.approvedRevision ?? entry.revision}`,
        },
      ],
    };
    return [wrote, approved];
  });

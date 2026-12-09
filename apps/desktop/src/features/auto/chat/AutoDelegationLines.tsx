import { useState } from 'react';
import type { AutoDelegation } from '@goodboy/db';
import type { Agent, AgentId, SessionId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { useAgentSpendById } from '../../../shared/hooks/useAgentSpendById';
import { spendTextOf } from '../../../shared/utils/spendTextOf';
import { AgentsCardRow } from './AgentsCardRow';
import { AgentsCardInset } from './AgentsCardInset';
import { agentRowsOf } from './agentRowsOf';
import { agentsCardFoldOf } from './agentsCardFoldOf';
import { AutoArtifactRow } from './AutoArtifactRow';
import { delegationArtifactsOf } from './delegationArtifactsOf';
import { publishRowsOf } from './publishRowsOf';
import { PublishRunRow } from './PublishRunRow';
import { useRowArrivals } from './hooks/useRowArrivals';
import { usePublishAct } from './usePublishAct';

type Props = {
  readonly sessionId: SessionId;
  readonly view: AutoTreeView;
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly agents: ReadonlyArray<Agent>;
  readonly onOpenChild: (agentId: AgentId) => void;
  readonly onOpenArtifact: (artifactId: string) => void;
};

export const AutoDelegationLines = ({
  sessionId,
  view,
  delegations,
  agents,
  onOpenChild,
  onOpenArtifact,
}: Props) => {
  const publishing = usePublishAct();
  const spend = useAgentSpendById({ sessionId });
  const [isExpanded, setIsExpanded] = useState(false);
  const rows = agentRowsOf({ view, delegations, agents });
  const arrivals = useRowArrivals({
    rows: rows.map((row) => ({ id: row.delegation.id, isSettled: row.state === 'done' })),
  });
  const fold = agentsCardFoldOf({ states: rows.map((row) => row.state) });
  const publishRows = publishRowsOf({ delegations });
  return (
    <ul aria-label="Delegations" className="flex min-w-0 flex-col gap-1">
      {fold.foldedCount === 0 ? null : (
        <li data-agents-fold="" className="flex px-1">
          <Button
            variant="quiet"
            size="xs"
            aria-expanded={isExpanded}
            onClick={() => setIsExpanded((was) => !was)}
          >
            {isExpanded ? 'Hide finished' : `Show ${fold.foldedCount} finished`}
          </Button>
        </li>
      )}
      {rows.map((row, index) => {
        if (fold.isFolded[index] === true && !isExpanded) {
          return null;
        }
        const delegation = row.delegation;
        const artifacts = delegationArtifactsOf({ view, delegationId: delegation.id });
        return (
          <li key={delegation.id} data-delegation={delegation.id} className="flex flex-col gap-2">
            <AgentsCardRow
              sessionId={sessionId}
              delegation={delegation}
              card={row.card}
              name={row.name}
              revision={row.revision}
              estimateKey={row.estimateKey}
              costText={spendTextOf({ spentUsd: spend.get(row.card.childAgentId) ?? 0 })}
              isEntering={!arrivals.presentIds.has(delegation.id)}
              isSettling={row.state === 'done' && !arrivals.settledIds.has(delegation.id)}
              onOpen={onOpenChild}
            />
            {artifacts.length === 0 ? null : (
              <AgentsCardInset>
                <ul aria-label="Artifacts" className="flex min-w-0 flex-col gap-1">
                  {artifacts.map((link) => (
                    <li key={link.artifactId} className="min-w-0">
                      <AutoArtifactRow link={link} onOpen={onOpenArtifact} />
                    </li>
                  ))}
                </ul>
              </AgentsCardInset>
            )}
          </li>
        );
      })}
      {publishRows.length === 0 ? null : (
        <li data-publish-run="">
          <AgentsCardInset>
            <PublishRunRow
              rows={publishRows}
              busyIds={publishing.busyIds}
              onAct={({ act, delegationIds }) =>
                void publishing.act({ act, delegationIds, sessionId })
              }
            />
          </AgentsCardInset>
        </li>
      )}
    </ul>
  );
};

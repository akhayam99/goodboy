import { useState } from 'react';
import { useRunGraph } from './hooks/useRunGraph';
import { agentAddressOf } from '../graph/agentAddressOf';
import type { AutoDelegation } from '@goodboy/db';
import type { Agent, AgentId, SessionId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { useAgentSpendById } from '../../../shared/hooks/useAgentSpendById';
import { spendTextOf } from '../../../shared/utils/spendTextOf';
import { AgentRow } from './AgentRow';
import { AgentRowFrame } from './AgentRowFrame';
import { agentRailsOf } from './agentRailsOf';
import { agentRowsOf } from './agentRowsOf';
import { agentsCardFoldOf } from './agentsCardFoldOf';
import { delegationArtifactsOf } from './delegationArtifactsOf';
import { leadCard } from './leadCard';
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
  const rows = agentRowsOf({ view, delegations, agents });
  const fold = agentsCardFoldOf({ states: rows.map((row) => row.state) });
  const [returnCard] = useState(() => leadCard.read({}));
  const returnIndex = rows.findIndex((row) => row.card.childAgentId === returnCard);
  const [isExpanded, setIsExpanded] = useState(fold.isFolded[returnIndex] === true);
  const [isTriesExpanded, setIsTriesExpanded] = useState(rows[returnIndex]?.state === 'retried');
  const model = useRunGraph({
    sessionId,
    rootAgentId: view.tree.rootAgentId,
    view,
  });
  const arrivals = useRowArrivals({
    rows: rows.map((row) => ({ id: row.delegation.id, isSettled: row.state === 'done' })),
  });
  const publishRows = publishRowsOf({ delegations });
  const triesCount = rows.filter((row) => row.state === 'retried').length;
  const shown = rows.filter(
    (row, index) =>
      (fold.isFolded[index] !== true || isExpanded) && (row.state !== 'retried' || isTriesExpanded),
  );
  const rails = agentRailsOf({ delegations: shown.map((row) => row.delegation) });
  return (
    <ol aria-label="Delegations" className="flex min-w-0 flex-col">
      {fold.foldedCount === 0 ? null : (
        <AgentRowFrame position="only" mark={null} dataAttributes={{ 'data-agents-fold': '' }}>
          <div className="flex">
            <Button
              variant="quiet"
              size="xs"
              aria-expanded={isExpanded}
              onClick={() => setIsExpanded((was) => !was)}
            >
              {isExpanded ? 'Hide finished' : `Show ${fold.foldedCount} finished`}
            </Button>
          </div>
        </AgentRowFrame>
      )}
      {triesCount === 0 ? null : (
        <AgentRowFrame position="only" mark={null} dataAttributes={{ 'data-agents-tries': '' }}>
          <div className="flex">
            <Button
              variant="quiet"
              size="xs"
              aria-expanded={isTriesExpanded}
              onClick={() => setIsTriesExpanded((was) => !was)}
            >
              {isTriesExpanded
                ? 'Hide earlier tries'
                : `${triesCount} earlier ${triesCount === 1 ? 'try' : 'tries'}`}
            </Button>
          </div>
        </AgentRowFrame>
      )}
      {shown.map((row, index) => (
        <AgentRow
          key={row.delegation.id}
          sessionId={sessionId}
          delegation={row.delegation}
          card={row.card}
          name={row.name}
          number={
            model === null
              ? null
              : (agentAddressOf({ graph: model.graph, agentId: row.card.childAgentId })?.number ??
                null)
          }
          revision={row.revision}
          position={rails[index] ?? 'only'}
          isNotOk={false}
          handoff={row.handoff?.sentence ?? null}
          waitText="Waiting"
          estimateKey={row.estimateKey}
          artifacts={delegationArtifactsOf({ view, delegationId: row.delegation.id })}
          costText={spendTextOf({ spentUsd: spend.get(row.card.childAgentId) ?? 0 })}
          isEntering={!arrivals.presentIds.has(row.delegation.id)}
          isSettling={row.state === 'done' && !arrivals.settledIds.has(row.delegation.id)}
          onOpen={onOpenChild}
          onOpenArtifact={onOpenArtifact}
        />
      ))}
      {publishRows.length === 0 ? null : (
        <AgentRowFrame position="only" mark={null} dataAttributes={{ 'data-publish-run': '' }}>
          <PublishRunRow
            rows={publishRows}
            busyIds={publishing.busyIds}
            onAct={({ act, delegationIds, isRemembered }) =>
              void publishing.act({ act, delegationIds, sessionId, isRemembered })
            }
          />
        </AgentRowFrame>
      )}
    </ol>
  );
};

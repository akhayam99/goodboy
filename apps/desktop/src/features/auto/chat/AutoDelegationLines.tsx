import type { AutoDelegation } from '@goodboy/db';
import type { Agent, AgentId, SessionId } from '@goodboy/types';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { agentAddressOf } from '../graph/agentAddressOf';
import { AgentPush } from './AgentPush';
import { AgentRow } from './AgentRow';
import { AgentRowFrame } from './AgentRowFrame';
import { AgentRowList, type AgentRowItem } from './AgentRowList';
import { agentRowsOf } from './agentRowsOf';
import { askOwnersOf } from './askOwnersOf';
import { delegationArtifactsOf } from './delegationArtifactsOf';
import { folderWaitTextOf } from './folderWaitTextOf';
import { groupFactsOf } from './groupFactsOf';
import { groupTriesOf } from './groupTriesOf';
import { useRowArrivals } from './hooks/useRowArrivals';
import { useRunGraph } from './hooks/useRunGraph';
import { moreWorkOf } from './moreWorkOf';
import { publishRowsOf } from './publishRowsOf';
import { publishSlotsOf } from './publishSlotsOf';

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
  const { rootAgentId } = view.tree;
  const model = useRunGraph({ sessionId, rootAgentId, view });
  const tries = groupTriesOf({ delegations, all: view.delegations });
  const askOwners = askOwnersOf({ view });
  const rows = agentRowsOf({ view, delegations, agents }).filter(
    (row) => !tries.claimedIds.has(row.delegation.id),
  );
  const arrivals = useRowArrivals({
    rows: rows.map((row) => ({ id: row.delegation.id, isSettled: row.state === 'done' })),
  });
  const facts = groupFactsOf({
    delegations: rows.map((row) => row.delegation),
    all: view.delegations,
    hasHead: rows.length > 1,
  });
  const publish = publishSlotsOf({
    rows: publishRowsOf({ delegations }),
    shownIds: new Set(rows.map((row) => row.delegation.id)),
  });
  const items = rows.map((row): AgentRowItem => {
    const { delegation, card } = row;
    const own = publish.byDelegation.get(delegation.id);
    const address =
      model === null ? null : agentAddressOf({ graph: model.graph, agentId: card.childAgentId });
    return {
      key: delegation.id,
      isWaiting: row.state === 'queued',
      node: (
        <AgentRow
          key={delegation.id}
          sessionId={sessionId}
          rootAgentId={rootAgentId}
          delegation={delegation}
          card={card}
          name={row.name}
          number={address?.number ?? null}
          revision={row.revision}
          isNotOk={false}
          handoff={row.handoff?.sentence ?? null}
          waitText={
            folderWaitTextOf({ delegation, view, graph: model?.graph ?? null }) ?? 'Waiting'
          }
          moreWork={moreWorkOf({ delegation, delegations: view.delegations })}
          project={facts.projectOf({ delegation })}
          tries={tries.byDelegation.get(delegation.id) ?? []}
          estimateKey={row.estimateKey}
          artifacts={delegationArtifactsOf({ view, delegationId: delegation.id })}
          isAskOwner={askOwners.get(card.childAgentId) === delegation.id}
          isEntering={!arrivals.presentIds.has(delegation.id)}
          isSettling={row.state === 'done' && !arrivals.settledIds.has(delegation.id)}
          onOpen={onOpenChild}
          onOpenArtifact={onOpenArtifact}
        >
          {own === undefined ? null : <AgentPush sessionId={sessionId} rows={[own]} look="row" />}
        </AgentRow>
      ),
    };
  });
  const pushes: ReadonlyArray<AgentRowItem> =
    publish.rest.length === 0
      ? []
      : [
          {
            key: 'publish',
            isWaiting: false,
            node: (
              <AgentRowFrame key="publish" mark={null} dataAttributes={{ 'data-publish-run': '' }}>
                <AgentPush sessionId={sessionId} rows={publish.rest} look="row" />
              </AgentRowFrame>
            ),
          },
        ];
  return <AgentRowList label="Agents" items={[...items, ...pushes]} />;
};

import { useMemo, useState } from 'react';
import type { AgentId, SessionId } from '@goodboy/types';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import { isAutoPlanStartedOf } from '../../../isAutoPlanStartedOf';
import { useAskingAgentIds } from '../../../../../shared/hooks/useAskingAgentIds';
import { agentEstimateKeyOf } from '../../agentEstimateKeyOf';
import { AgentPush } from '../../AgentPush';
import { AgentRow } from '../../AgentRow';
import { AgentRowFrame } from '../../AgentRowFrame';
import { AgentRowList, type AgentRowItem } from '../../AgentRowList';
import { agentRowStateOf } from '../../agentRowStateOf';
import { AgentsGroup } from '../../AgentsGroup';
import { askOwnersOf } from '../../askOwnersOf';
import { delegationArtifactsOf } from '../../delegationArtifactsOf';
import { folderWaitTextOf } from '../../folderWaitTextOf';
import { groupDetailOf } from '../../groupDetailOf';
import { groupFactsOf } from '../../groupFactsOf';
import { groupTriesOf } from '../../groupTriesOf';
import { useAgentsTime } from '../../hooks/useAgentsTime';
import { isGroupFoldableOf } from '../../isGroupFoldableOf';
import { leadCard } from '../../leadCard';
import { moreWorkOf } from '../../moreWorkOf';
import { publishRowsOf } from '../../publishRowsOf';
import { publishSlotsOf } from '../../publishSlotsOf';
import { revisionWordOf } from '../../revisionWordOf';
import { TraceFold } from '../TraceFold';
import { traceFoldOf } from '../traceFoldOf';
import { traceHeadOf } from '../traceHeadOf';
import { traceIsSettledOkOf } from '../traceIsSettledOkOf';
import { traceItemsOf } from '../traceItemsOf';
import { TraceLeadLine } from '../TraceLeadLine';
import { TracePlannedRow } from '../TracePlannedRow';
import type { TraceItem, TraceModel } from '../traceTypes';
import { traceWaitsForOf } from '../traceWaitsForOf';

type Props = {
  readonly sessionId: SessionId;
  readonly view: AutoTreeView;
  readonly trace: TraceModel;
  readonly segmentKey: string;
  readonly isLatest?: boolean;
  readonly onOpenChild: (agentId: AgentId) => void;
  readonly onOpenArtifact: (artifactId: string) => void;
};

type ItemParams = {
  readonly item: TraceItem;
};

export const AutoTrace = ({
  sessionId,
  view,
  trace,
  segmentKey,
  isLatest = true,
  onOpenChild,
  onOpenArtifact,
}: Props) => {
  const [returnCard] = useState(() => leadCard.read({}));
  const items = useMemo(() => traceItemsOf({ nodes: trace.nodes }), [trace]);
  const delegations = trace.nodes.flatMap((node) => node.delegation ?? []);
  const cards = trace.nodes.flatMap((node) => node.card ?? []);
  const states = cards.map((card) => agentRowStateOf({ card }));
  const publishRows = publishRowsOf({ delegations });
  const publish = publishSlotsOf({
    rows: publishRows,
    shownIds: new Set(delegations.map((delegation) => delegation.id)),
  });
  const agentIds = cards.map((card) => card.childAgentId);
  const askingIds = useAskingAgentIds({ sessionId, agentIds });
  const askOwners = askOwnersOf({ view });
  const rows = traceFoldOf({
    items,
    keptOpenIds: new Set([
      ...publish.byDelegation.keys(),
      ...askingIds.flatMap((agentId) => askOwners.get(agentId) ?? []),
    ]),
  });
  const head = traceHeadOf({
    trace,
    isPlanStarted: isAutoPlanStartedOf({ view }),
    askingIds,
  });
  const hasHead = trace.nodes.length > 1;
  const facts = groupFactsOf({ delegations, all: view.delegations, hasHead });
  const tries = groupTriesOf({ delegations, all: view.delegations });
  const time = useAgentsTime({ agentIds });
  const isOver = trace.nodes.every(
    (node, index) => traceIsSettledOkOf({ node, all: trace.nodes }) || states[index] === 'stopped',
  );

  const rowItemOf = ({ item }: ItemParams): AgentRowItem => {
    if (item.kind === 'lead') {
      return {
        key: item.key,
        isWaiting: false,
        node: <TraceLeadLine key={item.key} text={item.text} />,
      };
    }
    const { node } = item;
    const { delegation, card } = node;
    const folderWait = delegation === null ? null : folderWaitTextOf({ delegation, view });
    const waitText = folderWait ?? traceWaitsForOf({ node, all: trace.nodes }) ?? 'Not started';
    if (delegation === null || card === null) {
      return {
        key: item.key,
        isWaiting: true,
        node: <TracePlannedRow key={item.key} node={node} waitText={waitText} />,
      };
    }
    const own = publish.byDelegation.get(delegation.id);
    return {
      key: item.key,
      isWaiting: card.status.state === 'queued',
      node: (
        <AgentRow
          key={item.key}
          sessionId={sessionId}
          rootAgentId={view.tree.rootAgentId}
          delegation={delegation}
          card={card}
          name={node.title}
          revision={revisionWordOf({ card })}
          isNotOk={node.state === 'notOk'}
          waitText={waitText}
          moreWork={moreWorkOf({ delegation, delegations: view.delegations })}
          project={facts.projectOf({ delegation })}
          tries={tries.byDelegation.get(delegation.id) ?? []}
          estimateKey={agentEstimateKeyOf({ delegation, card })}
          artifacts={delegationArtifactsOf({ view, delegationId: delegation.id })}
          isAskOwner={askOwners.get(card.childAgentId) === delegation.id}
          onOpen={onOpenChild}
          onOpenArtifact={onOpenArtifact}
        >
          {own === undefined ? null : <AgentPush sessionId={sessionId} rows={[own]} look="row" />}
        </AgentRow>
      ),
    };
  };

  const rowItems = rows.map((row): AgentRowItem => {
    if (row.kind === 'item') {
      return rowItemOf({ item: row.item });
    }
    const isReturn = row.items.some(({ node }) => node.card?.childAgentId === returnCard);
    return {
      key: row.key,
      isWaiting: row.foldKind === 'waiting',
      node: (
        <TraceFold key={row.key} row={row} isOpenAtStart={isReturn}>
          <AgentRowList label={row.label} items={row.items.map((item) => rowItemOf({ item }))} />
        </TraceFold>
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

  return (
    <AgentsGroup
      label={head.name}
      head={hasHead ? { name: head.name, where: facts.where, counts: head.counts } : null}
      past={head.past}
      detail={groupDetailOf({ roleLabels: cards.map((card) => card.roleLabel), states, time })}
      isStopped={false}
      isFoldable={
        isOver &&
        cards.length === trace.nodes.length &&
        isGroupFoldableOf({ states: ['done'], publishRows, isAsking: askingIds.length > 0 })
      }
      isOpenAtStart={isLatest || cards.some((card) => card.childAgentId === returnCard)}
      leadLines={[]}
      dataAttributes={{ 'data-auto-trace': segmentKey }}
    >
      <AgentRowList label="Steps" items={[...rowItems, ...pushes]} />
    </AgentsGroup>
  );
};

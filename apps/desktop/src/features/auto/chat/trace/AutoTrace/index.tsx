import { useMemo, useState } from 'react';
import type { AgentId, SessionId } from '@goodboy/types';
import type { InsertionReply } from '../../../../../shared/types/transcriptInsertion';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import { agentEstimateKeyOf } from '../../agentEstimateKeyOf';
import { isAutoPlanStartedOf } from '../../../isAutoPlanStartedOf';
import { isAutoTreeAtRestOf } from '../../isAutoTreeAtRestOf';
import { revisionWordOf } from '../../revisionWordOf';
import { AutoCardReply } from '../../AutoCardReply';
import { delegationArtifactsOf } from '../../delegationArtifactsOf';
import { AgentRow } from '../../AgentRow';
import { AgentRowFrame } from '../../AgentRowFrame';
import { AgentsCardFrame } from '../../AgentsCardFrame';
import { AgentsCardHeader } from '../../AgentsCardHeader';
import { AgentsCardProviders } from '../../AgentsCardProviders';
import { PublishRunRow } from '../../PublishRunRow';
import { publishRowsOf } from '../../publishRowsOf';
import { useAgentsTotal } from '../../hooks/useAgentsTotal';
import { usePublishAct } from '../../usePublishAct';
import type { TraceToggleParams } from '../traceFoldTypes';
import { traceCountsOf } from '../traceCountsOf';
import { traceWaitsForOf } from '../traceWaitsForOf';
import { TraceFoldLine } from '../TraceFoldLine';
import { TraceLeadLine } from '../TraceLeadLine';
import { TracePlannedRow } from '../TracePlannedRow';
import { traceRailPositionOf } from '../traceRailPositionOf';
import { traceFactsOf } from '../traceFactsOf';
import { traceFoldOf } from '../traceFoldOf';
import { traceItemsOf } from '../traceItemsOf';
import type { TraceModel } from '../traceTypes';

type Props = {
  readonly sessionId: SessionId;
  readonly view: AutoTreeView;
  readonly trace: TraceModel;
  readonly segmentKey: string;
  readonly replies?: ReadonlyArray<InsertionReply>;
  readonly onOpenChild: (agentId: AgentId) => void;
  readonly onOpenArtifact: (artifactId: string) => void;
};

const NO_REPLIES: ReadonlyArray<InsertionReply> = [];

export const AutoTrace = ({
  sessionId,
  view,
  trace,
  segmentKey,
  replies = NO_REPLIES,
  onOpenChild,
  onOpenArtifact,
}: Props) => {
  const [openFolds, setOpenFolds] = useState<ReadonlySet<string>>(new Set());
  const publishing = usePublishAct();
  const items = useMemo(() => traceItemsOf({ nodes: trace.nodes }), [trace]);
  const isFinished = isAutoTreeAtRestOf({ view });
  const isPlanStarted = isAutoPlanStartedOf({ view });
  const rows = useMemo(
    () => traceFoldOf({ items, openFolds, isFinished }),
    [items, openFolds, isFinished],
  );
  const publishRows = publishRowsOf({
    delegations: trace.nodes.flatMap((node) => (node.delegation === null ? [] : [node.delegation])),
  });
  const toggle = ({ key }: TraceToggleParams) =>
    setOpenFolds((current) => {
      const next = new Set(current);
      if (next.has(key)) {
        next.delete(key);
        return next;
      }
      next.add(key);
      return next;
    });
  const counts = traceCountsOf({ trace });
  const agentIds = trace.nodes.flatMap((node) =>
    node.card === null ? [] : [node.card.childAgentId],
  );
  const total = useAgentsTotal({ sessionId, agentIds });
  const isAwaitingApproval = trace.nodes.every((node) => node.delegation === null);
  const countsText = isAwaitingApproval
    ? traceFactsOf({ trace, isPlanStarted })
    : [
        `${counts.done} of ${counts.total} done`,
        counts.failed > 0 ? `${counts.failed} failed` : null,
      ]
        .filter((part): part is string => part !== null)
        .join(', ');
  return (
    <AgentsCardFrame label={trace.name} dataAttributes={{ 'data-auto-trace': segmentKey }}>
      <AgentsCardHeader
        name={counts.total === 1 ? '1 agent' : `${counts.total} agents`}
        counts={countsText}
        total={total}
        providers={
          <AgentsCardProviders
            cards={trace.nodes.flatMap((node) => (node.card === null ? [] : [node.card]))}
          />
        }
      />
      {replies.map((reply) => (
        <AutoCardReply key={reply.key} reply={reply} />
      ))}
      <ol aria-label="Steps" className="flex min-w-0 flex-col gap-default">
        {rows.map((row, index) => {
          const position = traceRailPositionOf({ index, count: rows.length });
          if (row.kind === 'fold') {
            return <TraceFoldLine key={row.key} row={row} position={position} onToggle={toggle} />;
          }
          const { item } = row;
          if (item.kind === 'lead') {
            return <TraceLeadLine key={item.key} text={item.text} position={position} />;
          }
          const { node } = item;
          const waitText = traceWaitsForOf({ node, all: trace.nodes }) ?? 'Waiting';
          if (node.delegation === null || node.card === null) {
            return (
              <TracePlannedRow key={item.key} node={node} position={position} waitText={waitText} />
            );
          }
          const artifacts = delegationArtifactsOf({ view, delegationId: node.delegation.id });
          return (
            <AgentRow
              key={item.key}
              sessionId={sessionId}
              delegation={node.delegation}
              card={node.card}
              name={node.title}
              revision={revisionWordOf({ card: node.card })}
              position={position}
              isNotOk={node.state === 'notOk'}
              waitText={waitText}
              estimateKey={agentEstimateKeyOf({ delegation: node.delegation, card: node.card })}
              artifacts={artifacts}
              onOpen={onOpenChild}
              onOpenArtifact={onOpenArtifact}
            />
          );
        })}
        {publishRows.length === 0 ? null : (
          <AgentRowFrame position="only" mark={null} dataAttributes={{ 'data-publish-run': '' }}>
            <PublishRunRow
              rows={publishRows}
              busyIds={publishing.busyIds}
              onAct={({ act, delegationIds }) =>
                void publishing.act({ act, delegationIds, sessionId })
              }
            />
          </AgentRowFrame>
        )}
      </ol>
    </AgentsCardFrame>
  );
};

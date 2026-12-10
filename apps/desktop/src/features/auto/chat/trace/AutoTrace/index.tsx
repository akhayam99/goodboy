import { useContext, useMemo, useState } from 'react';
import type { AgentId, SessionId } from '@goodboy/types';
import type { InsertionReply } from '../../../../../shared/types/transcriptInsertion';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import { WorkTimeContext, familyActiveTime } from '../../../../workTreeModel/workTimeSource';
import { formatActiveTime } from '../../../../workTreeModel/workTime';
import { AutoArtifactRow } from '../../AutoArtifactRow';
import { agentEstimateKeyOf } from '../../agentEstimateKeyOf';
import { useAgentSpendById } from '../../../../../shared/hooks/useAgentSpendById';
import { spendTextOf } from '../../../../../shared/utils/spendTextOf';
import { isAutoPlanStartedOf } from '../../../isAutoPlanStartedOf';
import { isAutoTreeAtRestOf } from '../../isAutoTreeAtRestOf';
import { revisionWordOf } from '../../revisionWordOf';
import { AutoCardReply } from '../../AutoCardReply';
import { delegationArtifactsOf } from '../../delegationArtifactsOf';
import { PublishRunRow } from '../../PublishRunRow';
import { publishRowsOf } from '../../publishRowsOf';
import { usePublishAct } from '../../usePublishAct';
import type { TraceToggleParams } from '../traceFoldTypes';
import { TraceHeader } from '../TraceHeader';
import { traceCountsOf } from '../traceCountsOf';
import { traceWaitsForOf } from '../traceWaitsForOf';
import { TraceFoldLine } from '../TraceFoldLine';
import { TraceIncomingLine } from '../TraceIncomingLine';
import { TraceLeadLine } from '../TraceLeadLine';
import { TracePlannedRow } from '../TracePlannedRow';
import { TraceRow } from '../TraceRow';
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
  const spend = useAgentSpendById({ sessionId });
  const source = useContext(WorkTimeContext);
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
  const totalCost = spendTextOf({
    spentUsd: agentIds.reduce((sum, id) => sum + (spend.get(id) ?? 0), 0),
  });
  const totalTime =
    source === null || agentIds.length === 0
      ? null
      : formatActiveTime({ ms: familyActiveTime({ agentIds, source }).activeMs });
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
    <section
      aria-label={trace.name}
      data-soft-card=""
      data-auto-trace={segmentKey}
      className="flex min-w-0 flex-col gap-default rounded-lg border border-border-soft p-4"
    >
      <TraceHeader
        name={counts.total === 1 ? '1 agent' : `${counts.total} agents`}
        counts={countsText}
        total={[totalTime === '' ? null : totalTime, totalCost]
          .filter((part) => part !== null && part !== '')
          .join(' · ')}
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
            <TraceRow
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
              onOpen={onOpenChild}
            >
              {item.incoming === null ? null : <TraceIncomingLine incoming={item.incoming} />}
              {artifacts.length === 0 ? null : (
                <ul aria-label="Artifacts" className="flex min-w-0 flex-col gap-1">
                  {artifacts.map((link) => (
                    <li key={link.artifactId} className="min-w-0">
                      <AutoArtifactRow link={link} onOpen={onOpenArtifact} />
                    </li>
                  ))}
                </ul>
              )}
            </TraceRow>
          );
        })}
      </ol>
      {publishRows.length === 0 ? null : (
        <div data-publish-run="">
          <PublishRunRow
            rows={publishRows}
            busyIds={publishing.busyIds}
            onAct={({ act, delegationIds }) =>
              void publishing.act({ act, delegationIds, sessionId })
            }
          />
        </div>
      )}
    </section>
  );
};

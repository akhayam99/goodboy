import { useMemo, useState } from 'react';
import type { AgentId, SessionId } from '@goodboy/types';
import { Chip, FitColumns } from '@goodboy/ui';
import type { InsertionReply } from '../../../../../shared/types/transcriptInsertion';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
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
import { TraceFoldLine } from '../TraceFoldLine';
import { TraceFrame } from '../TraceFrame';
import { TraceHang } from '../TraceHang';
import { TraceIncomingLine } from '../TraceIncomingLine';
import { TraceLeadLine } from '../TraceLeadLine';
import { TracePlannedRow } from '../TracePlannedRow';
import { TraceRow } from '../TraceRow';
import { TRACE_COLUMNS } from '../traceColumns';
import { traceRailPositionOf } from '../traceRailPositionOf';
import { traceIsSettledOkOf } from '../traceIsSettledOkOf';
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
  const isDone =
    isFinished && trace.nodes.every((node) => traceIsSettledOkOf({ node, all: trace.nodes }));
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
  return (
    <div
      role="group"
      aria-label={trace.name}
      data-soft-card=""
      data-auto-trace={segmentKey}
      className="flex min-w-0 flex-col gap-tight"
    >
      <div className="flex min-h-6 min-w-0 items-center gap-tight px-3">
        <span className="text-ui text-foreground">{trace.name}</span>
        <span className="min-w-0 truncate text-meta text-faint-foreground">
          {traceFactsOf({ trace, isPlanStarted })}
        </span>
        <span className="flex-1" />
        {isDone ? <Chip tone="success" kind="state" label="Done" /> : null}
      </div>
      {replies.map((reply) => (
        <AutoCardReply key={reply.key} reply={reply} />
      ))}
      <FitColumns columns={TRACE_COLUMNS} edgePx={12}>
        <ol aria-label="Steps" className="flex min-w-0 flex-col">
          {rows.map((row, index) => {
            const position = traceRailPositionOf({ index, count: rows.length });
            if (row.kind === 'fold') {
              return (
                <TraceFrame key={row.key} position={position}>
                  <TraceFoldLine row={row} onToggle={toggle} />
                </TraceFrame>
              );
            }
            const { item } = row;
            if (item.kind === 'lead') {
              return (
                <TraceFrame key={item.key} position={position}>
                  <TraceLeadLine text={item.text} />
                </TraceFrame>
              );
            }
            const { node } = item;
            if (node.delegation === null || node.card === null) {
              return (
                <TraceFrame key={item.key} position={position}>
                  <TracePlannedRow node={node} />
                </TraceFrame>
              );
            }
            const artifacts = delegationArtifactsOf({ view, delegationId: node.delegation.id });
            return (
              <TraceFrame key={item.key} position={position}>
                <TraceRow
                  sessionId={sessionId}
                  delegation={node.delegation}
                  card={node.card}
                  name={node.title}
                  revision={revisionWordOf({ card: node.card })}
                  stepLabel={node.step.label}
                  estimateKey={agentEstimateKeyOf({ delegation: node.delegation, card: node.card })}
                  costText={spendTextOf({ spentUsd: spend.get(node.card.childAgentId) ?? 0 })}
                  onOpen={onOpenChild}
                />
                {item.incoming === null && artifacts.length === 0 ? null : (
                  <TraceHang>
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
                  </TraceHang>
                )}
              </TraceFrame>
            );
          })}
        </ol>
      </FitColumns>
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
    </div>
  );
};

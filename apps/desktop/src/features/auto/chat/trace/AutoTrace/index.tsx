import { useMemo, useState } from 'react';
import type { AgentId, SessionId } from '@goodboy/types';
import { Chip } from '@goodboy/ui';
import type { InsertionReply } from '../../../../../shared/types/transcriptInsertion';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import { AutoArtifactRow } from '../../AutoArtifactRow';
import { AgentsCardInset } from '../../AgentsCardInset';
import { AgentsCardRow } from '../../AgentsCardRow';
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
import { TraceBar } from '../TraceBar';
import type { TraceToggleParams } from '../traceFoldTypes';
import { TraceFoldLine } from '../TraceFoldLine';
import { TraceHandoff } from '../TraceHandoff';
import { TraceLeadLine } from '../TraceLeadLine';
import { TracePlannedRow } from '../TracePlannedRow';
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
      className="flex min-w-0 flex-col gap-2"
    >
      <div className="flex min-h-6 min-w-0 items-center gap-2 px-3">
        <span className="text-ui text-foreground">{trace.name}</span>
        <span className="min-w-0 truncate text-meta text-faint-foreground">
          {traceFactsOf({ trace, isPlanStarted })}
        </span>
        <span className="flex-1" />
        {isDone ? <Chip tone="success" kind="state" label="Done" /> : null}
      </div>
      <div className="px-3">
        <TraceBar
          states={trace.nodes.map((node) => node.state)}
          label={traceFactsOf({ trace, isPlanStarted })}
        />
      </div>
      {replies.map((reply) => (
        <AutoCardReply key={reply.key} reply={reply} />
      ))}
      <ol aria-label="Steps" className="flex min-w-0 flex-col gap-1">
        {rows.map((row) => {
          if (row.kind === 'fold') {
            return <TraceFoldLine key={row.key} row={row} onToggle={toggle} />;
          }
          const { item } = row;
          if (item.kind === 'handoff') {
            return <TraceHandoff key={item.key} to={item.to} text={item.text} />;
          }
          if (item.kind === 'lead') {
            return <TraceLeadLine key={item.key} text={item.text} />;
          }
          const { node } = item;
          if (node.delegation === null || node.card === null) {
            return (
              <li key={item.key} className="min-w-0">
                <TracePlannedRow node={node} />
              </li>
            );
          }
          const artifacts = delegationArtifactsOf({ view, delegationId: node.delegation.id });
          return (
            <li key={item.key} className="flex min-w-0 flex-col gap-1">
              <AgentsCardRow
                sessionId={sessionId}
                delegation={node.delegation}
                card={node.card}
                name={node.title}
                revision={revisionWordOf({ card: node.card })}
                stepLabel={node.step.label}
                estimateKey={agentEstimateKeyOf({ delegation: node.delegation, card: node.card })}
                costText={spendTextOf({ spentUsd: spend.get(node.card.childAgentId) ?? 0 })}
                isEntering={false}
                isSettling={false}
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
    </div>
  );
};

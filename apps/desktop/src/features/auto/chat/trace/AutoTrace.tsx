import { useMemo, useState } from 'react';
import type { AgentId, SessionId } from '@goodboy/types';
import { Chip } from '@goodboy/ui';
import type { InsertionReply } from '../../../../shared/types/transcriptInsertion';
import type { AutoTreeView } from '../../../../store/slices/auto-view/state';
import { AutoArtifactRow } from '../AutoArtifactRow';
import { AutoCardReply } from '../AutoCardReply';
import { delegationArtifactsOf } from '../delegationArtifactsOf';
import { PublishRunRow } from '../PublishRunRow';
import { publishRowsOf } from '../publishRowsOf';
import { usePublishAct } from '../usePublishAct';
import { TraceBar } from './TraceBar';
import type { TraceToggleParams } from './traceFoldTypes';
import { TraceFoldLine } from './TraceFoldLine';
import { TraceHandoff } from './TraceHandoff';
import { TraceLeadLine } from './TraceLeadLine';
import { TraceNodeRow } from './TraceNodeRow';
import { traceFactsOf } from './traceFactsOf';
import { traceFoldOf } from './traceFoldOf';
import { traceItemsOf } from './traceItemsOf';
import type { TraceModel } from './traceTypes';

type Props = {
  readonly sessionId: SessionId;
  readonly view: AutoTreeView;
  readonly trace: TraceModel;
  readonly replies?: ReadonlyArray<InsertionReply>;
  readonly onOpenChild: (agentId: AgentId) => void;
  readonly onOpenArtifact: (artifactId: string) => void;
};

const NO_REPLIES: ReadonlyArray<InsertionReply> = [];

export const AutoTrace = ({
  sessionId,
  view,
  trace,
  replies = NO_REPLIES,
  onOpenChild,
  onOpenArtifact,
}: Props) => {
  const [openFolds, setOpenFolds] = useState<ReadonlySet<string>>(new Set());
  const publishing = usePublishAct();
  const items = useMemo(() => traceItemsOf({ nodes: trace.nodes }), [trace]);
  const rows = useMemo(() => traceFoldOf({ items, openFolds }), [items, openFolds]);
  const publishRows = publishRowsOf({
    delegations: view.delegations.filter((delegation) => !delegation.isAdopted),
  });
  const isDone = trace.nodes.every((node) => node.state === 'done');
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
      data-auto-trace={view.tree.id}
      className="flex min-w-0 flex-col gap-2"
    >
      <div className="flex min-h-6 min-w-0 items-center gap-2 px-3">
        <span className="text-row text-foreground">{trace.name}</span>
        <span className="min-w-0 truncate text-meta text-faint-foreground">
          {traceFactsOf({ trace })}
        </span>
        <span className="flex-1" />
        {isDone ? <Chip tone="success" kind="state" label="Done" /> : null}
      </div>
      <div className="px-3">
        <TraceBar states={trace.nodes.map((node) => node.state)} label={traceFactsOf({ trace })} />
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
          const artifacts = delegationArtifactsOf({ view, delegationId: item.node.delegationId });
          return (
            <li key={item.key} className="flex min-w-0 flex-col gap-1">
              <TraceNodeRow node={item.node} onOpen={onOpenChild} />
              {artifacts.length === 0 ? null : (
                <ul aria-label="Artifacts" className="flex min-w-0 flex-col gap-1 px-3">
                  {artifacts.map((link) => (
                    <li key={link.artifactId} className="min-w-0">
                      <AutoArtifactRow link={link} onOpen={onOpenArtifact} />
                    </li>
                  ))}
                </ul>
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

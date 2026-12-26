import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EmptyLine, PageColumn, ScrollFade } from '@goodboy/ui';
import { RunSpine, type SpineMenuWrapParams } from '@goodboy/ui/run-spine';
import type { Agent, AgentId, Session } from '@goodboy/types';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import { AutoWorkTime } from '../../../../auto/chat/AutoWorkTime';
import { RunGraphMeta } from './RunGraphMeta';
import { RunGraphRowMenu } from './RunGraphRowMenu';
import { foldIndexOf } from './foldIndexOf';
import { spineRowsOf } from './spineRowsOf';
import type { RunGraphModel } from '../../../../auto/graph/runGraphTypes';

type OpenKeyParams = {
  readonly key: string | null;
};

type Props = {
  readonly session: Session;
  readonly agent: Agent;
  readonly view: AutoTreeView;
  readonly model: RunGraphModel;
  readonly openKey: string | null;
  readonly storyAgentId?: AgentId | null;
  readonly requestIndex?: number | null;
  readonly onOpenKeyChange: (params: OpenKeyParams) => void;
};

type ShowParams = {
  readonly rowKey: string;
};

export const RunGraph = ({
  session,
  agent,
  view,
  model,
  openKey,
  storyAgentId = null,
  requestIndex: requested = null,
  onOpenKeyChange,
}: Props) => {
  const { graph, events } = model;
  const [openFolds, setOpenFolds] = useState<ReadonlySet<number>>(new Set());
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const onShowRow = useCallback(
    ({ rowKey }: ShowParams) => {
      const requestIndex = graph.rowByKey.get(rowKey)?.requestIndex;
      const isFolded = graph.folds.some((fold) => fold.rowKeys.includes(rowKey));
      if (requestIndex !== undefined && isFolded) {
        setOpenFolds((current) => new Set([...current, requestIndex]));
      }
      setFocusKey(rowKey);
    },
    [graph],
  );
  const withMenu = useCallback(
    ({ id, children }: SpineMenuWrapParams) => (
      <RunGraphRowMenu
        sessionId={session.id}
        agentId={graph.rowByKey.get(id)?.agentId ?? null}
        rowKey={id}
        title={graph.rowByKey.get(id)?.title ?? ''}
        onOpen={() => onOpenKeyChange({ key: id })}
      >
        {children}
      </RunGraphRowMenu>
    ),
    [graph, onOpenKeyChange, session.id],
  );
  const addressedKey =
    storyAgentId === null ? null : (graph.rowKeyByAgentId.get(storyAgentId) ?? null);
  const shownFolds = useMemo((): ReadonlySet<number> => {
    const requestIndex =
      addressedKey === null ? undefined : graph.rowByKey.get(addressedKey)?.requestIndex;
    const isFolded =
      addressedKey !== null && graph.folds.some((fold) => fold.rowKeys.includes(addressedKey));
    const addressed = requestIndex !== undefined && isFolded ? [requestIndex] : [];
    const wanted =
      requested !== null && graph.folds.some((fold) => fold.requestIndex === requested)
        ? [requested]
        : [];
    return addressed.length === 0 && wanted.length === 0
      ? openFolds
      : new Set([...openFolds, ...addressed, ...wanted]);
  }, [addressedKey, graph, openFolds, requested]);
  const rows = useMemo(
    () =>
      spineRowsOf({ sessionId: session.id, view, graph, events, openFolds: shownFolds, onShowRow }),
    [session.id, view, graph, events, shownFolds, onShowRow],
  );
  useEffect(() => {
    if (focusKey === null) {
      return;
    }
    const head = listRef.current?.querySelector<HTMLElement>(`[data-spine-head="${focusKey}"]`);
    if (head === null || head === undefined) {
      return;
    }
    head.scrollIntoView({ block: 'nearest' });
    head.focus();
    setFocusKey(null);
  }, [focusKey, rows]);
  const wantedKey = openKey ?? addressedKey;
  const openId = wantedKey !== null && rows.some((row) => row.id === wantedKey) ? wantedKey : null;
  return (
    <ScrollFade className="min-h-0 flex-1" fadeFrom="background">
      <AutoWorkTime session={session}>
        <PageColumn width="measure" className="flex flex-col gap-default pb-section">
          <div
            ref={listRef}
            data-run-graph={agent.id}
            className="@container/agents flex flex-col gap-default"
          >
            <RunGraphMeta sessionId={session.id} view={view} graph={graph} />
            {graph.rows.length === 0 ? (
              <EmptyLine>No agents for now.</EmptyLine>
            ) : (
              <RunSpine
                label="Agents"
                rows={rows}
                openId={openId}
                withMenu={withMenu}
                onOpenChange={({ id }) => {
                  const fold = id === null ? null : foldIndexOf({ id });
                  if (fold !== null) {
                    setOpenFolds((current) => new Set([...current, fold]));
                    return;
                  }
                  onOpenKeyChange({ key: id });
                }}
              />
            )}
          </div>
        </PageColumn>
      </AutoWorkTime>
    </ScrollFade>
  );
};

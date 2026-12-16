import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EmptyLine, PageColumn, ScrollFade } from '@goodboy/ui';
import { RunSpine } from '@goodboy/ui/run-spine';
import type { Agent, Session } from '@goodboy/types';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import { AutoWorkTime } from '../../../../auto/chat/AutoWorkTime';
import { RunGraphMeta } from './RunGraphMeta';
import { foldIndexOf } from './foldIndexOf';
import { spineRowsOf } from './spineRowsOf';
import { useRunGraph } from './useRunGraph';

type OpenKeyParams = {
  readonly key: string | null;
};

type Props = {
  readonly session: Session;
  readonly agent: Agent;
  readonly view: AutoTreeView;
  readonly openKey: string | null;
  readonly onOpenKeyChange: (params: OpenKeyParams) => void;
};

type ShowParams = {
  readonly rowKey: string;
};

export const RunGraph = ({ session, agent, view, openKey, onOpenKeyChange }: Props) => {
  const { graph, events } = useRunGraph({ sessionId: session.id, rootAgentId: agent.id, view });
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
  const rows = useMemo(
    () => spineRowsOf({ sessionId: session.id, view, graph, events, openFolds, onShowRow }),
    [session.id, view, graph, events, openFolds, onShowRow],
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
  const openId = openKey !== null && rows.some((row) => row.id === openKey) ? openKey : null;
  return (
    <ScrollFade className="min-h-0 flex-1" fadeFrom="background">
      <AutoWorkTime session={session}>
        <PageColumn width="column" className="flex flex-col gap-default pb-section">
          <div ref={listRef} data-run-graph={agent.id} className="flex flex-col gap-default">
            <RunGraphMeta sessionId={session.id} view={view} graph={graph} />
            {graph.rows.length === 0 ? (
              <EmptyLine>No agents for now.</EmptyLine>
            ) : (
              <RunSpine
                label="Agents"
                rows={rows}
                openId={openId}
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

import { useContext, useMemo, type ReactNode } from 'react';
import { AutoSelectAgentContext } from '../autoSelectAgentContext';
import type { Agent, Session } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import type { TranscriptInsertion } from '../../../../shared/types/transcriptInsertion';
import { autoTreeOfAgent, type AutoTreeOfAgent } from '../../autoTreeOfAgent';
import { useAutoTrees } from '../../useAutoTrees';
import { useAutoChildChat } from '../../hooks/useAutoChildChat';
import type { ConversationStop } from '../../../../shared/types/conversationStop';
import { approvedPlanLabelOf } from '../../plan/approvedPlanReply';
import { AutoDelegationLines } from '../AutoDelegationLines';
import { autoDockStopOf } from '../autoDockStopOf';
import { isAutoTreeAtRestOf } from '../isAutoTreeAtRestOf';
import { AutoDock } from '../AutoDock';
import { AutoTurnCard } from '../AutoTurnCard';
import { AutoWorkTime } from '../AutoWorkTime';
import { mountedLineOf } from '../mountedLineOf';
import { batchesOf } from '../batchesOf';
import { mergedBatchesOf } from '../mergedBatchesOf';
import { composerPlaceholderOf } from '../composerPlaceholderOf';
import { useAutoTreeActions } from '../useAutoTreeActions';
import { scrollToTrace } from '../trace/scrollToTrace';
import { traceInsertionOf } from '../trace/traceInsertionOf';
import { traceSegmentsOf } from '../trace/traceSegmentsOf';
import { traceNowOf } from '../trace/traceNowOf';

type Params = {
  readonly session: Session;
  readonly agent: Agent;
};

export type AutoChat = Readonly<{
  tree: AutoTreeOfAgent | null;
  insertions: ReadonlyArray<TranscriptInsertion> | undefined;
  dock: ReactNode | undefined;
  composerPlaceholder: string | undefined;
  childTask: string | null;
  stop: ConversationStop | null;
  isFailureOwned: boolean;
  isTreeAtRest: boolean;
}>;

export const useAutoChat = ({ session, agent }: Params): AutoChat => {
  const views = useAutoTrees({ sessionId: session.id });
  const agents = useAppStore((state) => state.sessionPhaseRuns[session.id] ?? EMPTY_ARRAY);
  const rootTurn = useAppStore((state) => state.agentTurnState[agent.id] ?? null);
  const actions = useAutoTreeActions({ sessionId: session.id });
  const hostOpenChild = useContext(AutoSelectAgentContext);
  const { openChild: openChildPage, openArtifact } = actions;
  const openChild = hostOpenChild ?? openChildPage;
  const tree = useMemo(() => autoTreeOfAgent({ views, agentId: agent.id }), [views, agent.id]);
  const view = tree?.kind === 'root' ? tree.view : null;
  const child = useAutoChildChat({ session, agent, tree });

  const segments = useMemo(() => (view === null ? [] : traceSegmentsOf({ view })), [view]);

  const insertions = useMemo(() => {
    if (view === null) {
      return undefined;
    }
    const merged = mergedBatchesOf({ batches: batchesOf({ view }) });
    const traced = new Set(segments.flatMap((segment) => [...segment.delegationIds]));
    const cardBatches = merged
      .map((batch) => ({
        ...batch,
        delegations: batch.delegations.filter((delegation) => !traced.has(delegation.id)),
      }))
      .filter((batch) => batch.delegations.length > 0);
    const cards = cardBatches.map((batch): TranscriptInsertion => ({
      key: batch.key,
      beforeMs: batch.beforeMs,
      claimsReply: ({ text }) => approvedPlanLabelOf({ text }) !== null,
      node: ({ replies }) => (
        <AutoWorkTime session={session}>
          <AutoTurnCard delegations={batch.delegations} replies={replies}>
            <AutoDelegationLines
              sessionId={session.id}
              view={view}
              delegations={batch.delegations}
              agents={agents}
              onOpenChild={openChild}
              onOpenArtifact={openArtifact}
            />
          </AutoTurnCard>
        </AutoWorkTime>
      ),
    }));
    const traces = segments.map((segment) =>
      traceInsertionOf({
        session,
        view,
        segment,
        beforeMs:
          merged.find((batch) =>
            batch.delegations.some((delegation) => segment.delegationIds.has(delegation.id)),
          )?.beforeMs ?? null,
        onOpenChild: openChild,
        onOpenArtifact: openArtifact,
      }),
    );
    const lines = [...traces, ...cards];
    const tail: TranscriptInsertion = {
      key: `auto-tail-${view.tree.id}`,
      beforeMs: null,
      keptEchoIds: view.droppedMessageIds,
      node: null,
    };
    const mounted = mountedLineOf({ view });
    const mountedLine: ReadonlyArray<TranscriptInsertion> =
      mounted === null
        ? []
        : [
            {
              key: `auto-mounted-${view.tree.id}`,
              beforeMs: null,
              node: (
                <p data-auto-mounted className="text-ui text-muted-foreground">
                  {mounted}
                </p>
              ),
            },
          ];
    return [...lines, ...mountedLine, tail];
  }, [view, segments, agents, openChild, openArtifact, session]);

  const now = traceNowOf({ segments });

  const stop =
    view === null
      ? null
      : autoDockStopOf({
          view,
          rootTurn,
          rootAgent: agent,
          isStopping: actions.isStopping,
          stop: () => void actions.stop({ view }),
          now,
          showTrace: () => scrollToTrace({ segmentKey: now?.segmentKey ?? '' }),
        });

  const dock =
    view === null ? undefined : (
      <AutoDock
        sessionId={session.id}
        view={view}
        rootAgent={agent}
        onOpenArtifact={openArtifact}
        actions={actions}
      />
    );

  return {
    tree,
    insertions: insertions ?? child.insertions,
    dock,
    composerPlaceholder:
      view === null ? child.composerPlaceholder : composerPlaceholderOf({ view }),
    childTask: child.task,
    stop,
    isFailureOwned: view?.tree.phase === 'blocked',
    isTreeAtRest: view !== null && isAutoTreeAtRestOf({ view }),
  };
};

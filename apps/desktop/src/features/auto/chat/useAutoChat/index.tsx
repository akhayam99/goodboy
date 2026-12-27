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
import type { ConversationDecision } from '../../../decisions/conversationDecision';
import { planInsertionsOf } from '../../decisions/planInsertionsOf';
import { useLeadDecisions } from '../../decisions/hooks/useLeadDecisions';
import { AutoDelegationLines } from '../AutoDelegationLines';
import { autoDockStopOf } from '../autoDockStopOf';
import { isAutoTreeAtRestOf } from '../isAutoTreeAtRestOf';
import { isRecoveryLeadLine } from '../isRecoveryLeadLine';
import { isFoldableLeadText } from '../isFoldableLeadText';
import { AutoDockLive } from '../AutoDockLive';
import { AutoTurnCard } from '../AutoTurnCard';
import { AutoWorkTime } from '../AutoWorkTime';
import { mountedLineOf } from '../mountedLineOf';
import { turnAgentsOf } from '../turnAgentsOf';
import { composerPlaceholderOf } from '../composerPlaceholderOf';
import { useAutoLiveRow } from '../hooks/useAutoLiveRow';
import { useAutoTreeActions, type AutoTreeActions } from '../useAutoTreeActions';
import type { RunGraphModel } from '../../graph/runGraphTypes';
import { useRunGraph } from '../hooks/useRunGraph';
import { useCommentRunQuote } from '../../hooks/useCommentRunQuote';
import { traceInsertionOf } from '../trace/traceInsertionOf';
import { traceSegmentsOf } from '../trace/traceSegmentsOf';

type Params = {
  readonly session: Session;
  readonly agent: Agent;
};

export type AutoChat = Readonly<{
  tree: AutoTreeOfAgent | null;
  insertions: ReadonlyArray<TranscriptInsertion> | undefined;
  decisions: ReadonlyArray<ConversationDecision>;
  dock: ReactNode | undefined;
  composerPlaceholder: string | undefined;
  childTask: string | null;
  stop: ConversationStop | null;
  failure: AutoTreeActions['failure'];
  isFailureOwned: boolean;
  isTreeAtRest: boolean;
  runGraph: RunGraphModel | null;
  leadPhrase: string | null;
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

  const commentQuote = useCommentRunQuote({ sessionId: session.id, agent });

  const segments = useMemo(() => (view === null ? [] : traceSegmentsOf({ view })), [view]);

  const insertions = useMemo(() => {
    if (view === null) {
      return undefined;
    }
    const turns = turnAgentsOf({ view });
    const traced = new Set(segments.flatMap((segment) => [...segment.delegationIds]));
    const cardTurns = turns
      .map((turn) => ({
        ...turn,
        delegations: turn.delegations.filter((delegation) => !traced.has(delegation.id)),
      }))
      .filter((turn) => turn.delegations.length > 0);
    const segmentTurns = segments.map((segment) => ({
      segment,
      beforeMs:
        turns.find((turn) => [...segment.delegationIds].some((id) => turn.spawnedIds.has(id)))
          ?.beforeMs ?? null,
    }));
    const latestMs = Math.max(
      ...[...cardTurns, ...segmentTurns].map((group) => group.beforeMs ?? Number.POSITIVE_INFINITY),
    );
    const cards = cardTurns.map((batch): TranscriptInsertion => ({
      key: batch.key,
      beforeMs: batch.beforeMs,
      claimsReply: ({ text }) => approvedPlanLabelOf({ text }) !== null,
      claimsLead: ({ text }) => isFoldableLeadText({ text }),
      claimsRecovery: ({ text, atMs, prevAtMs, nextAtMs }) =>
        isRecoveryLeadLine({ view, text, atMs, prevAtMs, nextAtMs }),
      node: ({ leadLines }) => (
        <AutoWorkTime session={session}>
          <AutoTurnCard
            sessionId={session.id}
            view={view}
            delegations={batch.delegations}
            agents={agents}
            isLatest={batch.beforeMs === latestMs}
            leadLines={leadLines}
          >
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
    const traces = segmentTurns.map(({ segment, beforeMs }) =>
      traceInsertionOf({
        session,
        view,
        segment,
        beforeMs,
        isLatest: (beforeMs ?? Number.POSITIVE_INFINITY) === latestMs,
        onOpenChild: openChild,
        onOpenArtifact: openArtifact,
      }),
    );
    const lines = [...(commentQuote === null ? [] : [commentQuote]), ...traces, ...cards];
    const tail: TranscriptInsertion = {
      key: `auto-tail-${view.tree.id}`,
      beforeMs: null,
      keptEchoIds: view.droppedMessageIds,
      claimsReply: ({ text }) => approvedPlanLabelOf({ text }) !== null,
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
    const plans = planInsertionsOf({
      sessionId: session.id,
      view,
      onOpenArtifact: openArtifact,
    });
    return [...lines, ...plans, ...mountedLine, tail];
  }, [view, segments, agents, openChild, openArtifact, session, commentQuote]);

  const runGraph = useRunGraph({
    sessionId: session.id,
    rootAgentId: tree === null ? agent.id : tree.view.tree.rootAgentId,
    view: tree === null ? null : tree.view,
  });

  const decisions = useLeadDecisions({ sessionId: session.id, view, rootAgent: agent, actions });

  const liveRow = useAutoLiveRow({ agent, view });
  const shownInsertions = useMemo(
    () =>
      insertions === undefined || liveRow === null
        ? insertions
        : [...insertions, liveRow.insertion],
    [insertions, liveRow],
  );

  const stop =
    view === null
      ? null
      : autoDockStopOf({
          view,
          rootTurn,
          rootAgent: agent,
          isStopping: actions.isStopping,
          stop: () => void actions.stop({ view }),
        });

  const dock =
    view === null ? undefined : (
      <AutoDockLive sessionId={session.id} view={view} rootAgent={agent} actions={actions} />
    );

  return {
    tree,
    insertions: shownInsertions ?? child.insertions,
    decisions,
    dock,
    composerPlaceholder:
      view === null ? child.composerPlaceholder : composerPlaceholderOf({ view }),
    childTask: child.task,
    stop,
    failure: actions.failure,
    isFailureOwned: view?.tree.phase === 'blocked',
    isTreeAtRest: view !== null && isAutoTreeAtRestOf({ view }),
    runGraph,
    leadPhrase: liveRow?.phrase ?? null,
  };
};

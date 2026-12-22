import { useContext, useMemo, type ReactNode } from 'react';
import { AutoSelectAgentContext } from '../autoSelectAgentContext';
import type { Agent, Session } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import type { TranscriptInsertion } from '../../../../shared/types/transcriptInsertion';
import { autoTreeOfAgent, type AutoTreeOfAgent } from '../../autoTreeOfAgent';
import { useAutoTrees } from '../../useAutoTrees';
import { useAutoChildChat } from '../../hooks/useAutoChildChat';
import type { ConversationStop } from '../../../../shared/types/conversationStop';
import { levelGateOf } from '@goodboy/core/auto';
import { approvedPlanLabelOf } from '../../plan/approvedPlanReply';
import { AutoDelegationLines } from '../AutoDelegationLines';
import { autoDockStopOf } from '../autoDockStopOf';
import { isAutoTreeAtRestOf } from '../isAutoTreeAtRestOf';
import { isRecoveryLeadLine } from '../isRecoveryLeadLine';
import { isFoldableLeadText } from '../isFoldableLeadText';
import { AutoDock } from '../AutoDock';
import { AutoTurnCard } from '../AutoTurnCard';
import { AutoWorkTime } from '../AutoWorkTime';
import { mountedLineOf } from '../mountedLineOf';
import { leadBudgetInsertionsOf } from '../leadBudgetInsertionsOf';
import { useLeadBudgetRaises } from '../hooks/useLeadBudgetRaises';
import { turnAgentsOf } from '../turnAgentsOf';
import { composerPlaceholderOf } from '../composerPlaceholderOf';
import { useAutoLiveRow } from '../hooks/useAutoLiveRow';
import { useAutoTreeActions } from '../useAutoTreeActions';
import type { RunGraphModel } from '../../graph/runGraphTypes';
import { useRunGraph } from '../hooks/useRunGraph';
import { useCommentRunQuote } from '../../hooks/useCommentRunQuote';
import { SentWorkLine } from '../SentWorkLine';
import { sentWorkOf } from '../sentWorkOf';
import { dockPlanOf } from '../../dockPlanOf';
import { leadNotesNoticeOf } from '../leadNotesNoticeOf';
import type { ConversationShow } from '../../../../shared/types/conversationStop';
import { traceInsertionOf } from '../trace/traceInsertionOf';
import { traceSegmentsOf } from '../trace/traceSegmentsOf';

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
  runGraph: RunGraphModel | null;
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

  const { raises, onRaised } = useLeadBudgetRaises({ treeId: view?.tree.id ?? null });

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
    const cards = cardTurns.map((batch): TranscriptInsertion => ({
      key: batch.key,
      beforeMs: batch.beforeMs,
      claimsReply: ({ text }) => approvedPlanLabelOf({ text }) !== null,
      claimsLead: ({ text }) => isFoldableLeadText({ text }),
      claimsRecovery: ({ text, atMs, prevAtMs, nextAtMs }) =>
        isRecoveryLeadLine({ view, text, atMs, prevAtMs, nextAtMs }),
      node: ({ replies, leadLines }) => (
        <AutoWorkTime session={session}>
          <AutoTurnCard
            sessionId={session.id}
            view={view}
            delegations={batch.delegations}
            agents={agents}
            replies={replies}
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
    const traces = segments.map((segment) =>
      traceInsertionOf({
        session,
        view,
        segment,
        beforeMs:
          turns.find((turn) => [...segment.delegationIds].some((id) => turn.spawnedIds.has(id)))
            ?.beforeMs ?? null,
        onOpenChild: openChild,
        onOpenArtifact: openArtifact,
      }),
    );
    const sent = sentWorkOf({ view, agents }).map((work): TranscriptInsertion => ({
      key: work.key,
      beforeMs: work.beforeMs,
      node: <SentWorkLine sessionId={session.id} work={work} onOpen={openChild} />,
    }));
    const lines = [...(commentQuote === null ? [] : [commentQuote]), ...traces, ...cards, ...sent];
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
    const budget = leadBudgetInsertionsOf({ sessionId: session.id, view, raises, onRaised });
    return [...lines, ...mountedLine, ...budget, tail];
  }, [view, segments, agents, openChild, openArtifact, session, commentQuote, raises, onRaised]);

  const runGraph = useRunGraph({
    sessionId: session.id,
    rootAgentId: tree === null ? agent.id : tree.view.tree.rootAgentId,
    view: tree === null ? null : tree.view,
  });

  const liveRow = useAutoLiveRow({ agent, view });
  const shownInsertions = useMemo(
    () => (insertions === undefined || liveRow === null ? insertions : [...insertions, liveRow]),
    [insertions, liveRow],
  );

  const summarizerRound = useAppStore((state) => state.summarizerRounds[session.id] ?? null);
  const dismissedGoal = useAppStore((state) => state.dismissedNewGoals[session.id] ?? null);
  const hasNotes = leadNotesNoticeOf({ round: summarizerRound, dismissedGoal }).isUpdated;
  const plan = view === null ? null : dockPlanOf({ view });
  const isConsumed =
    view?.level !== undefined &&
    levelGateOf({ level: view.level, decision: { kind: 'permission', action: 'approvePlan' } }) ===
      'free';
  const extras: ReadonlyArray<ConversationShow> = [
    ...(plan?.kind === 'settled' && !isConsumed
      ? [
          {
            label: 'Open plan',
            run: () => openArtifact(plan.row.artifact.artifactId),
          },
        ]
      : []),
    ...(hasNotes
      ? [
          {
            label: 'See notes',
            run: () =>
              useAppStore
                .getState()
                .openDrawer({ kind: 'lead-notes', sessionId: session.id, payload: null }),
          },
        ]
      : []),
  ];
  const stop =
    view === null
      ? null
      : autoDockStopOf({
          view,
          rootTurn,
          rootAgent: agent,
          isStopping: actions.isStopping,
          stop: () => void actions.stop({ view }),
          extras,
        });

  const dock =
    view === null ? undefined : (
      <AutoDock
        sessionId={session.id}
        view={view}
        rootAgent={agent}
        onOpenArtifact={openArtifact}
        actions={actions}
        isInStrip={stop !== null}
      />
    );

  return {
    tree,
    insertions: shownInsertions ?? child.insertions,
    dock,
    composerPlaceholder:
      view === null ? child.composerPlaceholder : composerPlaceholderOf({ view }),
    childTask: child.task,
    stop,
    isFailureOwned: view?.tree.phase === 'blocked',
    isTreeAtRest: view !== null && isAutoTreeAtRestOf({ view }),
    runGraph,
  };
};

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { AgentId, OpenQuestion, ProviderRunId, Session } from '@goodboy/types';
import { ErrorStrip, PANE_RHYTHM, ScrollFade, appScrollIntoView, appScrollTo } from '@goodboy/ui';
import {
  EMPTY_ARRAY,
  useAppStore,
  useSessionLoading,
  useSessionSlackDrafts,
  useTranscript,
} from '../../../../store';
import { useTranscriptItems } from '../../hooks/useTranscriptItems';
import { clusterOperations } from '../../utils/cluster-operations';
import { conversationRows } from '../../utils/conversationRows';
import { livePhraseOf } from '../../utils/livePhraseOf';
import { permissionFor, toolStatus } from '../../utils/toolStatus';
import { turnFootersFor } from '../../utils/turnOutcome';
import { useProviderHealth } from '../../../../shared/hooks/useProviderHealth';
import { ChatInput } from '../ChatInput';
import { ConversationColumn } from '../ConversationColumn';
import { isBranchlessSession } from '../../../../shared/utils/isBranchlessSession';
import { MountSuggestionStack } from './parts/MountSuggestionStack';
import { useTranscriptMountProposals } from '../../../suggestions/useTranscriptMountProposals';
import { useMountProposalActions } from '../../../suggestions/useMountProposalActions';
import { mountProposalsByRun } from '../../../suggestions/transcriptMountProposals';
import { ChatTailSlot } from './parts/ChatTailSlot';
import { TranscriptPlaceholder } from './parts/TranscriptPlaceholder';
import { OtherAgentQuestionButton } from './parts/OtherAgentQuestionButton';
import { TranscriptRows } from './TranscriptRows';
import { ChatImageLoaderProvider } from './ChatImageLoaderProvider';
import { firstUnseenRowKeyOf } from './firstUnseenRowKeyOf';
import type { TranscriptInsertion } from '../../../../shared/types/transcriptInsertion';
import { revealPacer } from '../../reveal/revealPacer';
import { releaseFollowAt } from '../../releaseFollowAt';
import { TRANSCRIPT_FLOOR_PX, useScrollPin } from './useScrollPin';
import { anchorKeyOf } from './anchorKeyOf';
import { DecisionScope } from '../../../decisions/decisionSurfaces';
import { useConversationDecisions } from './useConversationDecisions';
import type { ConversationDecision } from '../../../decisions/conversationDecision';
import { useSessionQuestions } from './useSessionQuestions';
import { useAskDock } from './useAskDock';
import { useTranscriptViewport } from './useTranscriptViewport';
import { useTranscriptAnchor } from './useTranscriptAnchor';
import { TranscriptSkeleton } from './parts/TranscriptSkeleton';
import { TrimmedTranscriptStart } from './parts/TrimmedTranscriptStart';
import { SessionEndedLine } from './parts/SessionEndedLine';
import { ToolNeedDock } from './parts/ToolNeedDock';
import { TranscriptFloats } from './parts/TranscriptFloats';
import { resolveSessionRepo } from '../../../../store/slices/worktrees/resolveSessionRepo';
import { useDockFailure } from './useDockFailure';
import { useTranscriptLoad } from '../../../../shared/hooks/useTranscriptLoad';
import { useMarkAgentViewed } from './useMarkAgentViewed';
import { useRetryRun } from './useRetryRun';
import { isTurnThinking } from '../../utils/isTurnThinking';
import { turnStateOf } from './turnStateOf';
import { waitingForOf } from './waitingForOf';
import { useTurnEndAnnouncement } from './useTurnEndAnnouncement';
import type { OpenTranscriptAt } from '../../openTranscriptAt';
import type { ConversationStop } from '../../../../shared/types/conversationStop';

type Props = {
  readonly session: Session;
  readonly isActive?: boolean;
  readonly agentId?: AgentId | null;
  readonly topInset?: 'roomy' | 'tight';
  readonly hasComposer?: boolean;
  readonly composerPlaceholder?: string;
  readonly composerNotice?: ReactNode;
  readonly briefLabel?: string;
  readonly insertions?: ReadonlyArray<TranscriptInsertion>;
  readonly composerLead?: ReactNode;
  readonly decisions?: ReadonlyArray<ConversationDecision>;
  readonly mode?: ChatViewMode;
  readonly onOpenTranscript?: OpenTranscriptAt;
  readonly composerStop?: ConversationStop | null;
  readonly isFailureOwned?: boolean;
};

type ChatViewMode = 'conversation' | 'record' | 'steps';

export const ChatView = ({
  session,
  isActive = true,
  agentId,
  topInset = 'roomy',
  hasComposer = true,
  composerPlaceholder,
  composerNotice,
  briefLabel,
  insertions: given,
  composerLead,
  decisions = EMPTY_ARRAY,
  mode = 'record',
  onOpenTranscript,
  composerStop = null,
  isFailureOwned = false,
}: Props) => {
  const storedAgentId = useAppStore((s) => s.selectedAgentId[session.id] ?? null) as AgentId | null;
  const selectedAgentId = agentId === undefined ? storedAgentId : agentId;
  const events = useTranscript(selectedAgentId);
  const items = useTranscriptItems({ sessionId: session.id, agentId: selectedAgentId, events });
  const taggedItems = useMemo(
    () => ({ agentId: selectedAgentId, items }),
    [selectedAgentId, items],
  );
  const deferredTagged = useDeferredValue(taggedItems);
  const transcriptStale = deferredTagged.agentId !== selectedAgentId;
  const deferredItems = transcriptStale ? items : deferredTagged.items;
  const loading = useSessionLoading(session.id);
  const transcriptLoad = useTranscriptLoad({
    sessionId: session.id,
    agentId: selectedAgentId,
    isActive,
    isSelecting: agentId === undefined,
  });
  const loadSessionArtifacts = useAppStore((s) => s.loadSessionArtifacts);
  const phaseRuns = useAppStore((s) => s.sessionPhaseRuns[session.id] ?? EMPTY_ARRAY);
  const selectedRun = phaseRuns.find((run) => run.id === selectedAgentId);

  useEffect(() => {
    if (!isActive) {
      return;
    }
    void loadSessionArtifacts(session.id);
  }, [isActive, loadSessionArtifacts, session.id]);

  useMarkAgentViewed({
    sessionId: session.id,
    agentId: selectedAgentId,
    isActive,
    lastFinishedAt: selectedRun?.lastFinishedAt ?? null,
    lastViewedAt: selectedRun?.lastViewedAt ?? null,
  });

  const worktreePath = useAppStore((s) => (s.sessionWorktrees[session.id] ?? [])[0] ?? null);
  const diffWorktreePath = useAppStore(
    (state) => resolveSessionRepo({ state, sessionId: session.id })?.worktreePath ?? null,
  );
  const isBranchless = useAppStore((s) =>
    isBranchlessSession({ branch: s.sessionBranches[session.id] }),
  );
  const refreshProviders = useAppStore((s) => s.refreshProviders);
  const { openQuestions, answeredQuestions } = useSessionQuestions({ sessionId: session.id });
  const agentQuestionCount = openQuestions.filter(
    (question) => question.createdByAgentId === selectedAgentId,
  ).length;
  const isTranscriptReady = !transcriptStale && transcriptLoad.isCached && !loading.transcript;
  const failedLoad = transcriptLoad.failure;
  const isLoadingShown =
    (!transcriptLoad.isCached && failedLoad === null) ||
    (loading.transcript && deferredItems.length === 0);
  const anchorKey = useMemo(
    () => (isTranscriptReady ? anchorKeyOf({ items: deferredItems }) : undefined),
    [isTranscriptReady, deferredItems],
  );
  const { scrollerRef, tailRef, pinned, isBehind, onScroll, userInput, jumpToLatest, isHolding } =
    useScrollPin({
      deps: [deferredItems, agentQuestionCount],
      agentId: selectedAgentId,
      anchorKey,
      onRevealOverflow: ({ keys }) => {
        for (const key of keys) {
          revealPacer.flush({ key });
        }
      },
    });
  const [tailSlot, setTailSlot] = useState<HTMLElement | null>(null);
  const fadeHostRef = useRef<HTMLDivElement>(null);

  const providerId = session.providerPreference.defaultProvider;
  const isProviderDisconnected = useProviderHealth({ providerId }).standing === 'signed_out';

  const agentState = useAppStore((s) =>
    selectedAgentId === null ? null : (s.agentTurnState[selectedAgentId] ?? null),
  );
  const turnStateForRun = turnStateOf({ agentState, selectedAgentId, session });
  const agentKind = turnStateForRun.kind;
  const isEnded = agentKind === 'ended';
  const activeRunId =
    turnStateForRun.kind === 'running' || turnStateForRun.kind === 'blocked'
      ? turnStateForRun.runId
      : null;
  const turnFooters = useMemo(() => turnFootersFor({ items, activeRunId }), [items, activeRunId]);
  const isConversation = mode === 'conversation';
  const isTurnLive = activeRunId !== null;
  const isAskInDock = isConversation && hasComposer && !isEnded && selectedAgentId != null;
  const { desk, list, decisionIds, insertions } = useConversationDecisions({
    sessionId: session.id,
    agentId: selectedAgentId,
    isAskInChat: isAskInDock,
    given: decisions,
    insertions: given,
  });
  const askDock = useAskDock({
    sessionId: session.id,
    agentId: selectedAgentId,
    isAskInDock,
    isAskLapsed: selectedRun?.status === 'stopped',
  });
  const rows = useMemo(
    () =>
      isConversation
        ? conversationRows({ items: deferredItems, isLive: isTurnLive, askDock })
        : clusterOperations(deferredItems),
    [askDock, deferredItems, isConversation, isTurnLive],
  );
  const unseenSince = useAppStore((state) =>
    selectedAgentId == null ? null : (state.agentUnseenSince[selectedAgentId] ?? null),
  );
  const newFromKey = useMemo(
    () =>
      firstUnseenRowKeyOf({
        rows,
        sinceMs: unseenSince === null ? null : Date.parse(unseenSince),
      }),
    [rows, unseenSince],
  );
  useTurnEndAnnouncement({ isTurnLive, rows });
  const lastItem = items[items.length - 1];
  const lastRow = rows[rows.length - 1];
  const lastClusterRunning =
    !isConversation &&
    lastRow?.kind === 'operations' &&
    lastRow.items.some(
      (i) =>
        i.kind === 'tool_call' &&
        toolStatus({
          item: i,
          activeRunId,
          permission: permissionFor({ items: lastRow.items, toolUseId: i.toolUseId }),
        }) === 'running',
    );
  const canStop = hasComposer && !isEnded && selectedAgentId != null;
  const isThinking =
    isConversation || canStop
      ? agentKind === 'running' || agentKind === 'starting'
      : isTurnThinking({
          isTurnRunning: agentKind === 'running',
          lastItem,
          isLastClusterRunning: lastClusterRunning,
        });
  const thinkingStartedAt = turnStateForRun.kind === 'running' ? turnStateForRun.startedAt : null;
  const projectName = useAppStore((s) =>
    selectedRun?.mountId === undefined
      ? null
      : ((s.sessionProjectMounts[session.id] ?? []).find(
          (mount) => mount.mountId === selectedRun?.mountId,
        )?.mountName ?? null),
  );
  const thinkingPhrase = useMemo(
    () => livePhraseOf({ lastItem, project: projectName }),
    [lastItem, projectName],
  );
  const waitingFor = useMemo(
    () => waitingForOf({ agents: phaseRuns, parentId: selectedAgentId }),
    [phaseRuns, selectedAgentId],
  );

  useTranscriptViewport({ hostRef: fadeHostRef, scrollerRef, onScroll, userInput });

  const { suspend: suspendAnchor } = useTranscriptAnchor({ scrollerRef, isHolding });

  const openDrawer = useAppStore((s) => s.openDrawer);
  const handleOpenDiff = useCallback(
    (filePath: string) => {
      if (diffWorktreePath == null || isBranchless) {
        return;
      }
      openDrawer({
        kind: 'file-diff',
        sessionId: session.id,
        payload: { source: { kind: 'worktree', worktreePath: diffWorktreePath }, path: filePath },
      });
    },
    [diffWorktreePath, isBranchless, openDrawer, session.id],
  );
  const { retryingRunId, retryRun } = useRetryRun({
    sessionId: session.id,
    agentId: selectedAgentId,
    events,
    worktreePath,
  });
  const { failure: dockFailure, errorDock } = useDockFailure({
    items,
    isInDock: isAskInDock,
    hasFailed: !isFailureOwned && (agentKind === 'error' || selectedRun?.status === 'failed'),
    retryingRunId,
    retry: retryRun,
  });
  const mountProposals = useTranscriptMountProposals({ session });
  const mountProposalActions = useMountProposalActions({ sessionId: session.id });
  const loadSessionEvents = useAppStore((s) => s.loadSessionEvents);

  useEffect(() => {
    if (loadSessionEvents == null) {
      return;
    }
    void loadSessionEvents({ sessionId: session.id });
  }, [loadSessionEvents, session.id]);

  const mountSuggestionsByRun = useMemo(() => {
    const nodes = new Map<ProviderRunId, ReactNode>();
    for (const [runId, proposals] of mountProposalsByRun({ proposals: mountProposals })) {
      nodes.set(
        runId,
        <MountSuggestionStack
          proposals={proposals}
          phaseRuns={phaseRuns}
          actions={mountProposalActions}
        />,
      );
    }
    return nodes;
  }, [mountProposalActions, mountProposals, phaseRuns]);

  const openQuestionScrollTarget = useAppStore((s) => s.openQuestionScrollTarget);
  const clearOpenQuestionScroll = useAppStore((s) => s.clearOpenQuestionScroll);

  const slackDrafts = useSessionSlackDrafts(session.id);
  const loadSessionSlackDrafts = useAppStore((s) => s.loadSessionSlackDrafts);

  useEffect(() => {
    void loadSessionSlackDrafts(session.id);
  }, [session.id, loadSessionSlackDrafts]);

  const oqByTurnOrdinal = useMemo(() => {
    const map = new Map<number | null, OpenQuestion[]>();
    for (const q of [...openQuestions, ...answeredQuestions]) {
      if (q.createdByAgentId !== selectedAgentId || (isAskInDock && q.status === 'open')) {
        continue;
      }
      const ordinal = q.turnOrdinal ?? null;
      const bucket = map.get(ordinal);
      if (bucket) {
        bucket.push(q);
      } else {
        map.set(ordinal, [q]);
      }
    }
    for (const bucket of map.values()) {
      bucket.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    }
    return map;
  }, [openQuestions, answeredQuestions, selectedAgentId, isAskInDock]);

  const isBlank =
    failedLoad === null &&
    deferredItems.length === 0 &&
    oqByTurnOrdinal.size === 0 &&
    slackDrafts.length === 0 &&
    (insertions ?? []).length === 0;

  const waitingHere = useMemo(
    () =>
      openQuestions.filter(
        (question) => question.status === 'open' && question.createdByAgentId === selectedAgentId,
      ),
    [openQuestions, selectedAgentId],
  );

  const resolveAttempts = useAppStore((s) => s.sessionResolveAttempts?.[session.id] ?? EMPTY_ARRAY);
  const resolverAgentIds = useMemo(
    () => new Set<string>(resolveAttempts.map((attempt) => attempt.agentId)),
    [resolveAttempts],
  );
  const isResolverChat = selectedAgentId != null && resolverAgentIds.has(selectedAgentId);
  const otherAgentQuestion = useMemo(
    () =>
      isResolverChat
        ? null
        : (openQuestions.find(
            (question) =>
              question.createdByAgentId != null &&
              question.createdByAgentId !== selectedAgentId &&
              !resolverAgentIds.has(question.createdByAgentId) &&
              !decisionIds.has(`question:${question.id}`),
          ) ?? null),
    [decisionIds, isResolverChat, openQuestions, resolverAgentIds, selectedAgentId],
  );
  const otherAgentQuestionCount = useMemo(() => {
    if (otherAgentQuestion?.createdByAgentId == null) {
      return 0;
    }
    return openQuestions.filter(
      (question) => question.createdByAgentId === otherAgentQuestion.createdByAgentId,
    ).length;
  }, [openQuestions, otherAgentQuestion]);
  const otherAgentName =
    phaseRuns.find((run) => run.id === otherAgentQuestion?.createdByAgentId)?.name ??
    'another agent';

  useEffect(() => {
    const target = openQuestionScrollTarget;
    if (!target || target.agentId !== selectedAgentId || transcriptStale) {
      return;
    }
    const node = document.querySelector(`[data-oq-anchor="${target.questionId}"]`);
    if (node) {
      suspendAnchor();
      releaseFollowAt({ element: node });
      appScrollIntoView({ element: node, behavior: 'smooth', block: 'center' });
      clearOpenQuestionScroll();
      return;
    }
    let hasOrdinalBearing = false;
    for (const cards of oqByTurnOrdinal.values()) {
      if (cards.some((q) => q.id === target.questionId)) {
        hasOrdinalBearing = true;
        break;
      }
    }
    if (hasOrdinalBearing) {
      return;
    }
    const el = scrollerRef.current;
    if (el) {
      suspendAnchor();
      appScrollTo({ viewport: el, top: el.scrollHeight, behavior: 'smooth' });
    }
    clearOpenQuestionScroll();
  }, [
    openQuestionScrollTarget,
    selectedAgentId,
    deferredItems,
    transcriptStale,
    oqByTurnOrdinal,
    clearOpenQuestionScroll,
    scrollerRef,
    suspendAnchor,
  ]);

  return (
    <DecisionScope desk={desk} list={list}>
      <div className="flex min-h-0 flex-1 flex-col">
        <div ref={fadeHostRef} className="relative flex min-h-0 flex-1 flex-col">
          <ScrollFade
            className="flex-1"
            fadeSize="h-12"
            viewportClassName={topInset === 'tight' ? 'pt-2' : 'pt-6'}
          >
            <ConversationColumn className="h-full">
              {isLoadingShown && list.count === 0 ? (
                <TranscriptSkeleton />
              ) : isBlank ? (
                <TranscriptPlaceholder
                  session={session}
                  agentId={selectedAgentId}
                  slotRef={setTailSlot}
                />
              ) : (
                <>
                  {isLoadingShown ? <TranscriptSkeleton /> : null}
                  {failedLoad === null ? null : (
                    <ErrorStrip
                      labels={['this transcript']}
                      error={failedLoad.error}
                      onRetry={transcriptLoad.retry}
                    />
                  )}
                  <ul
                    data-find-root
                    data-scroll-content=""
                    className={PANE_RHYTHM.transcript.turns}
                  >
                    <TrimmedTranscriptStart agent={selectedRun ?? null} />
                    <ChatImageLoaderProvider key={session.id} sessionId={session.id}>
                      <TranscriptRows
                        rows={rows}
                        newFromKey={newFromKey}
                        oqByTurnOrdinal={oqByTurnOrdinal}
                        slackDrafts={slackDrafts}
                        sessionId={session.id}
                        selectedAgentId={selectedAgentId}
                        workingDir={worktreePath}
                        onRefreshAuth={refreshProviders}
                        onOpenDiff={handleOpenDiff}
                        isThinking={isThinking && !canStop}
                        thinkingPhrase={thinkingPhrase}
                        thinkingStartedAt={thinkingStartedAt}
                        onRetryRun={retryRun}
                        retryingRunId={retryingRunId}
                        mountSuggestionsByRun={mountSuggestionsByRun}
                        activeRunId={activeRunId}
                        turnFooters={turnFooters}
                        briefLabel={briefLabel}
                        {...(insertions !== undefined && { insertions })}
                        {...(onOpenTranscript !== undefined && { onOpenTranscript })}
                        isStepsOnly={mode === 'steps'}
                        errorDock={errorDock}
                        scrollerRef={scrollerRef}
                      />
                    </ChatImageLoaderProvider>
                    <ChatTailSlot slotRef={setTailSlot} />
                  </ul>
                  <div
                    ref={tailRef}
                    aria-hidden
                    data-transcript-tail=""
                    style={{ height: TRANSCRIPT_FLOOR_PX }}
                  />
                </>
              )}
            </ConversationColumn>
          </ScrollFade>
          <TranscriptFloats
            desk={desk}
            scrollerRef={scrollerRef}
            waitingHere={waitingHere}
            isAskInDock={isAskInDock}
            isPinned={pinned}
            isStepsOnly={mode === 'steps'}
            isBehind={isBehind}
            onSuspendAnchor={suspendAnchor}
            onJump={jumpToLatest}
          />
        </div>
        {hasComposer &&
        selectedAgentId != null &&
        otherAgentQuestion != null &&
        otherAgentQuestionCount > 0 ? (
          <OtherAgentQuestionButton
            sessionId={session.id}
            agentName={otherAgentName}
            questionId={otherAgentQuestion.id}
            count={otherAgentQuestionCount}
          />
        ) : null}
        <ToolNeedDock sessionId={session.id} />
        {!hasComposer ? (
          composerNotice === undefined ? null : (
            <ConversationColumn className="py-3">{composerNotice}</ConversationColumn>
          )
        ) : isEnded ? (
          agentQuestionCount > 0 ? null : (
            <SessionEndedLine />
          )
        ) : selectedAgentId ? (
          <ChatInput
            key={agentId === undefined ? session.id : `${session.id}:${agentId}`}
            session={session}
            agentId={agentId}
            providerDisconnected={isProviderDisconnected}
            placeholderOverride={composerPlaceholder}
            composerDock={{
              slot: tailSlot,
              lead: composerLead,
              hasAsks: isAskInDock,
              live: {
                phrase: thinkingPhrase,
                startedAt: thinkingStartedAt,
                waitingFor,
                stepAgentId: null,
              },
              stop: composerStop,
              failure: dockFailure,
            }}
          />
        ) : null}
      </div>
    </DecisionScope>
  );
};

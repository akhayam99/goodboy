import type { Agent, AgentId, IsoDateTime, SessionId } from '@goodboy/types';
import { listLatestTurnEventsForAgent, listMessagesForAgent } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { isWindowInFront } from '../../../shared/lib/isWindowInFront';
import { invokeAgentMarkViewed } from '../../../features/workflows/workflows';
import { workSurfaceFocus } from '../session-view/workSurfaceFocus';
import { EMPTY_LOADING } from '../sessions/sessionMutators';
import { flushTurnEvents } from '../transcripts/buffer';
import { STREAM_BUDGETS } from '../transcripts/streamBudgets';
import { readWholeTranscript } from '../transcripts/readWholeTranscript';
import { transcriptReads } from '../transcripts/transcriptReads';
import type { GetFn, SetFn } from './types';
import { stampAgentSubtreeViewed } from './stampAgentSubtreeViewed';
import { unseenBoundariesOf } from './unseenBoundariesOf';

type SelectOptions = {
  readonly isSelecting?: boolean;
  readonly isMarkingViewed?: boolean;
};

export const selectAgent = (set: SetFn, get: GetFn) => {
  return async (sessionId: SessionId, agentId: AgentId, options: SelectOptions = {}) => {
    const isSelecting = options.isSelecting ?? true;
    const canMarkViewed = options.isMarkingViewed ?? true;
    const stampedAt = new Date().toISOString() as IsoDateTime;
    const prevAgentId = get().selectedAgentId[sessionId] ?? null;
    const runs = get().sessionPhaseRuns[sessionId] ?? [];
    const additionalAgentIds =
      isSelecting && prevAgentId != null && prevAgentId !== agentId ? [prevAgentId] : [];
    const selection = (state: ReturnType<GetFn>) =>
      isSelecting ? { selectedAgentId: { ...state.selectedAgentId, [sessionId]: agentId } } : {};
    const stamp = stampAgentSubtreeViewed({
      runs,
      rootAgentId: agentId,
      stampedAt,
      additionalAgentIds,
    });

    let isSeen = false;

    const markViewed = (): Promise<void> => {
      if (!isSeen) {
        return Promise.resolve();
      }
      return Promise.all(
        [...stamp.agentIds].map((id) =>
          invokeAgentMarkViewed(id, stampedAt).catch(() => undefined),
        ),
      ).then(() => undefined);
    };

    const stampRuns = (runs: ReadonlyArray<Agent>): ReadonlyArray<Agent> => {
      if (!isSeen) {
        return runs;
      }
      return stampAgentSubtreeViewed({
        runs,
        rootAgentId: agentId,
        stampedAt,
        additionalAgentIds,
      }).runs;
    };

    if (isSelecting) {
      set((state) => ({
        ...workSurfaceFocus({
          sessionId,
          focus: { kind: 'agent', agentId },
          activeLens: state.activeLens,
          selectedAgentId: state.selectedAgentId,
        }),
        agentUnseenSince: unseenBoundariesOf({
          boundaries: state.agentUnseenSince,
          agent: runs.find((candidate) => candidate.id === agentId),
          leftAgentId: prevAgentId,
          agentId,
        }),
      }));
    }

    const cached = get().transcripts[agentId];
    if (cached) {
      if (import.meta.env.DEV) {
        console.log(`[perf] selectAgent:${agentId} cached`);
      }
      isSeen = canMarkViewed && isWindowInFront();
      const gap = get().transcriptGaps[agentId];
      const isReadDue = gap === 'unread' || gap === 'failed';
      set((state) => {
        const current = state.sessionLoading[sessionId] ?? EMPTY_LOADING;
        return {
          ...selection(state),
          ...(isReadDue
            ? { transcriptGaps: { ...state.transcriptGaps, [agentId]: 'reading' as const } }
            : {}),
          sessionLoading: {
            ...state.sessionLoading,
            [sessionId]: { ...current, transcript: false },
          },
          sessionPhaseRuns: {
            ...state.sessionPhaseRuns,
            [sessionId]: stampRuns(state.sessionPhaseRuns[sessionId] ?? []),
          },
        };
      });
      if (isReadDue) {
        void readWholeTranscript({ set, get, sessionId, agentId, isSelecting });
      }
      await markViewed();
      void get().refreshUnreadWorkspaces();
      return;
    }
    const claim = transcriptReads.claim({ key: agentId });
    set((state) => {
      const current = state.sessionLoading[sessionId] ?? EMPTY_LOADING;
      return {
        ...selection(state),
        sessionLoading: {
          ...state.sessionLoading,
          [sessionId]: { ...current, transcript: true },
        },
      };
    });
    const INITIAL_LIMIT = STREAM_BUDGETS.initialTranscriptRows;
    const tInitial = performance.now();
    flushTurnEvents();
    try {
      const [messages, { events, isWhole: isPageWhole }] = await Promise.all([
        listMessagesForAgent(tauriDatabase, agentId, { limit: INITIAL_LIMIT }),
        listLatestTurnEventsForAgent({ db: tauriDatabase, agentId, limit: INITIAL_LIMIT }),
      ]);
      if (!claim.isCurrent()) {
        return;
      }
      if (import.meta.env.DEV) {
        console.log(
          `[perf] selectAgent:initial ${(performance.now() - tInitial).toFixed(0)}ms (${events.length} events)`,
        );
      }
      isSeen = canMarkViewed && isWindowInFront();
      set((state) => {
        const current = state.sessionLoading[sessionId] ?? EMPTY_LOADING;
        const live = state.transcripts[agentId];
        const isWhole =
          live === undefined ? isPageWhole : state.transcriptGaps[agentId] === undefined;
        return {
          transcripts: { ...state.transcripts, [agentId]: live ?? events },
          transcriptGaps: {
            ...state.transcriptGaps,
            [agentId]: isWhole ? undefined : 'reading',
          },
          ...(isSelecting ? { messages: { ...state.messages, [sessionId]: messages } } : {}),
          sessionLoading: {
            ...state.sessionLoading,
            [sessionId]: { ...current, transcript: false },
          },
          sessionPhaseRuns: {
            ...state.sessionPhaseRuns,
            [sessionId]: stampRuns(state.sessionPhaseRuns[sessionId] ?? []),
          },
        };
      });
      await markViewed();
      void get().refreshUnreadWorkspaces();
      if (claim.isCurrent() && get().transcriptGaps[agentId] === 'reading') {
        void readWholeTranscript({ set, get, sessionId, agentId, isSelecting });
      }
    } catch (err) {
      if (!claim.isCurrent()) {
        return;
      }
      set((state) => {
        const current = state.sessionLoading[sessionId] ?? EMPTY_LOADING;
        return {
          sessionLoading: {
            ...state.sessionLoading,
            [sessionId]: { ...current, transcript: false },
          },
        };
      });
      throw err;
    }
  };
};

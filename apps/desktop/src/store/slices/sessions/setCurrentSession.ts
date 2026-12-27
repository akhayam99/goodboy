import type { IsoDateTime, Message, SessionId, TurnState } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import {
  listAgentRunIdsForSession,
  listAgentTurnSpanRoutes,
  listTelemetryForSession,
  setSetting as dbSetSetting,
  summarizeSessionTelemetry,
} from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { invokeAgentList } from '../../../features/workflows/workflows';
import { listPlansForSession as invokeListPlansForSession } from '../../../features/plans/plans';
import { storedAgentKind, type AgentKind } from '../../../features/session/agent-kind';
import { SETTING_LAST_SESSION_ID } from '../../../features/settings/settings';
import { EMPTY_LOADING } from './sessionMutators';
import type { SessionLoadingFlags } from './state';
import { seedRunRoutingFromSpans } from '../turn/seedRunRoutingFromSpans';
import { mergeRunHistory } from '../agents/mergeRunHistory';
import type { GetFn, SetFn } from './types';
import { sessionById } from './sessionIndex';
import { withAgentsError } from './withAgentsError';
import { selectStageSessionIds } from '../../../shared/navigation/selectStageSessionIds';
import { sessionReads } from '../../runtime/state-writes/sessionReads';

export const setCurrentSession = (set: SetFn, get: GetFn) => {
  return async (id: SessionId | null) => {
    if (get().currentSessionId === id) {
      if (id !== null) {
        await get().ensureSessionSlots(id);
      }
      return;
    }
    sessionReads.open();
    const tSwitch = performance.now();
    const stateNow = get();
    const isFocusMove = id !== null && selectStageSessionIds({ state: stateNow }).includes(id);
    const isLight = id !== null && stateNow.lightAgentSessions[id] === true;
    const cached = id
      ? {
          telemetry: stateNow.sessionTelemetry[id] !== undefined,
          slots: stateNow.sessionSlotsLoad[id] === 'loaded',
          plans: stateNow.sessionPlans[id] !== undefined,
          agents: stateNow.sessionPhaseRuns[id] !== undefined && !isLight,
        }
      : null;
    const initialLoading: SessionLoadingFlags = id
      ? {
          agents: cached ? !cached.agents : true,
          transcript: false,
          telemetry: cached ? !cached.telemetry : true,
          slots: cached ? !cached.slots : true,
          plans: cached ? !cached.plans : true,
          summary: true,
        }
      : EMPTY_LOADING;
    set((state) => {
      return {
        currentSessionId: id,
        sessionSummary: null,
        sessionLoading: id
          ? { ...state.sessionLoading, [id]: initialLoading }
          : state.sessionLoading,
        activeLens: id && !isFocusMove ? { ...state.activeLens, [id]: null } : state.activeLens,
        selectedAgentId:
          id && !isFocusMove ? { ...state.selectedAgentId, [id]: null } : state.selectedAgentId,
        openSessionDraftWorkspaceId: id === null ? state.openSessionDraftWorkspaceId : null,
        openBoardWorkspaceId: id === null ? state.openBoardWorkspaceId : null,
        goodboyNamedSessionId:
          id === state.goodboyNamedSessionId ? state.goodboyNamedSessionId : null,
      };
    });
    void dbSetSetting(tauriDatabase, SETTING_LAST_SESSION_ID, id ?? '');
    if (!id) {
      return;
    }
    get().markSessionOpened({ sessionId: id });
    void get().loadSessionOverrides(id);
    const perf = (op: string) => {
      const t0 = performance.now();
      return () => {
        if (import.meta.env.DEV) {
          console.log(`[perf] session:${op} ${(performance.now() - t0).toFixed(0)}ms`);
        }
      };
    };
    if (import.meta.env.DEV) {
      console.log(`[perf] session:switchSync ${(performance.now() - tSwitch).toFixed(0)}ms`);
    }

    const markDone = (key: keyof SessionLoadingFlags): void => {
      set((state) => {
        if (state.currentSessionId !== id) {
          return {};
        }
        const current = state.sessionLoading[id] ?? EMPTY_LOADING;
        return {
          sessionLoading: { ...state.sessionLoading, [id]: { ...current, [key]: false } },
        };
      });
    };

    const endSummary = perf('summary');
    void summarizeSessionTelemetry(tauriDatabase, id)
      .then((summary) => {
        set((state) => (state.currentSessionId === id ? { sessionSummary: summary } : {}));
      })
      .catch(() => {})
      .finally(() => {
        endSummary();
        markDone('summary');
      });

    if (get().sessionBranches[id]) {
      void get()
        .refreshSessionPr(id)
        .then(() => get().refreshSessionPrDetail(id));
    }

    if (!cached?.telemetry) {
      const endTelemetry = perf('telemetry');
      void listTelemetryForSession(tauriDatabase, id)
        .then((telemetry) => {
          set((state) => ({
            sessionTelemetry: { ...state.sessionTelemetry, [id]: telemetry },
          }));
        })
        .catch((error: unknown) => {
          console.error(`[telemetry] load failed for session ${id}`, formatError(error));
        })
        .finally(() => {
          endTelemetry();
          markDone('telemetry');
        });
    }

    if (!cached?.slots) {
      const endSlots = perf('slots');
      void get()
        .ensureSessionSlots(id)
        .finally(() => endSlots());
    }

    void get().loadGoalAttachments({ type: 'session', id });

    void get().loadSessionOpenQuestions(id);

    if (!cached?.plans) {
      const endPlans = perf('plans');
      const plansRead = sessionReads.plans({ sessionId: id });
      void invokeListPlansForSession(id)
        .then((plans) => {
          set((state) =>
            plansRead.isCurrent() ? { sessionPlans: { ...state.sessionPlans, [id]: plans } } : {},
          );
        })
        .catch((error: unknown) => {
          console.error(`[plans] load failed for session ${id}`, formatError(error));
        })
        .finally(() => {
          endPlans();
          markDone('plans');
        });
    }

    if (cached?.agents === true || isLight) {
      void get().loadSessionRunHistory({ sessionId: id });
    }
    if (cached?.agents === true) {
      void get().recoverArtifactScouts({ sessionId: id });
      void get()
        .loadResolveSession({ sessionId: id })
        .catch((error: unknown) => {
          console.error('[resolve] load failed', formatError(error));
        });
    }
    if (isLight) {
      void get().openSessionAgents({ sessionId: id });
    }
    if (cached?.agents !== true && !isLight) {
      const endAgents = perf('agents+runIds');
      const endPhaseRunList = perf('agents:phaseRunList');
      const endRunIds = perf('agents:runIds');
      void Promise.all([
        invokeAgentList(id).finally(() => endPhaseRunList()),
        listAgentRunIdsForSession(tauriDatabase, id).finally(() => endRunIds()),
        listAgentTurnSpanRoutes({ db: tauriDatabase, sessionId: id }).catch((error: unknown) => {
          console.error(`[turn spans] load failed for session ${id}`, formatError(error));
          return [];
        }),
      ])
        .then(([agents, agentRunIds, spanRoutes]) => {
          const seededTurnState: Record<string, TurnState> = {};
          const session = sessionById(get().sessions, id);
          const sessionState =
            session?.state ??
            ({ kind: 'idle', lastActivityAt: new Date().toISOString() } as TurnState);
          for (const agent of agents) {
            if (agent.status === 'running' && agent.runId) {
              seededTurnState[agent.id] = {
                kind: 'running',
                runId: agent.runId,
                startedAt: agent.startedAt ?? (new Date().toISOString() as IsoDateTime),
              };
            } else if (agent.status === 'failed') {
              seededTurnState[agent.id] = {
                kind: 'error',
                message: 'agent failed',
                failedAt: agent.completedAt ?? (new Date().toISOString() as IsoDateTime),
              };
            } else {
              seededTurnState[agent.id] =
                sessionState.kind === 'ended'
                  ? sessionState
                  : { kind: 'idle', lastActivityAt: new Date().toISOString() as IsoDateTime };
            }
          }

          const kindOverridesFromDb: Record<string, AgentKind> = {};
          for (const agent of agents) {
            if (agent.kind) {
              kindOverridesFromDb[agent.id] = storedAgentKind({ kind: agent.kind });
            }
          }
          set((state) => ({
            sessionPhaseRuns: { ...state.sessionPhaseRuns, [id]: agents },
            agentRunHistory: mergeRunHistory({
              history: state.agentRunHistory,
              eventRunIds: agentRunIds,
              routes: spanRoutes,
              agents,
            }),
            runRouting: seedRunRoutingFromSpans({
              runRouting: state.runRouting,
              routes: spanRoutes,
            }),
            agentTurnState: { ...state.agentTurnState, ...seededTurnState },
            agentKindOverride: { ...state.agentKindOverride, ...kindOverridesFromDb },
          }));
          markDone('agents');
          void get().recoverArtifactScouts({ sessionId: id });
          void get()
            .loadResolveSession({ sessionId: id })
            .catch((error: unknown) => {
              void get().emitNotification({
                kind: 'error',
                severity: 'error',
                title: "Couldn't load resolver outcomes",
                body: formatError(error),
                sessionId: id,
              });
            });

          if (!get().selectedAgentId[id]) {
            set((state) => ({
              messages: { ...state.messages, [id]: [] as ReadonlyArray<Message> },
            }));
            markDone('transcript');
          }
        })
        .catch((error: unknown) => {
          console.error(`[agents] load failed for session ${id}`, formatError(error));
          set((state) => ({
            sessionAgentsError: withAgentsError({
              errors: state.sessionAgentsError,
              sessionId: id,
              error: formatError(error),
            }),
          }));
          markDone('agents');
          markDone('transcript');
        })
        .finally(() => endAgents());
    }
  };
};

import type {
  Agent,
  IsoDateTime,
  Project,
  Session,
  SessionExternalTask,
  SessionId,
  TurnState,
  Workflow,
  WorkspaceId,
} from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import {
  listExternalTasksForWorkspace,
  listProjectsForWorkspace,
  listSessionsForWorkspace,
  listWorktreesForSessions,
  setSetting as dbSetSetting,
  summarizeWorkspaceProviderTelemetry,
  summarizeWorkspaceTelemetry,
  touchWorkspaceLastAccessed,
  updateSessionActiveProject,
  updateSessionWriteDestination,
} from '@goodboy/db';
import type { SessionWorktree } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { listLiveRunIds } from '../../../features/chat/turn';
import { isMainWindow } from '../../../features/workspace/window';
import { invokeBudgetAlertsList } from '../../../features/budget/budget';
import {
  invokeWorkflowList,
  invokeWorkflowsForSession,
  invokeStepDefList,
} from '../../../features/workflows/workflows';
import {
  SETTING_LAST_SESSION_ID,
  SETTING_LAST_WORKSPACE_ID,
} from '../../../features/settings/settings';
import { stopWork } from '../../runtime/live-work/stopWork';
import { createLatestOnly } from '../../runtime/state-writes/latestOnly';
import { buildProviderSpendBreakdown, loadCurrentProviderBudgetStatuses } from '../budget';
import { storedAgentKind, type AgentKind } from '../../../features/session/agent-kind';
import {
  reattachableTurn,
  reconcileLoadedAgent,
  reconcileLoadedSessions,
} from '../sessions/reconcileSessionRuns';
import { sessionById } from '../sessions/sessionIndex';
import { reattachLiveTurn } from '../turn/reattachLiveTurn';
import { resumeInterruptedAgents } from '../turn/resumeInterruptedAgents';
import { buildSessionProjectMounts } from '../worktrees/buildSessionProjectMounts';
import { hydrateWriteDestination } from '../project-mounts/hydrateWriteDestination';
import { verifyWorkspaceWorktrees } from '../project-mounts/verify/verifyWorkspaceWorktrees';
import { workspaceVerification } from '../project-mounts/verify/workspaceVerification';
import { clearPendingTurnEvents } from '../transcripts/buffer';
import { beginWorkspaceSwitch } from './beginWorkspaceSwitch';
import { clearedWorkspaceState } from './clearedWorkspaceState';
import { failWorkspaceSwitch } from './failWorkspaceSwitch';
import { refuseWorkspaceSwitch } from './refuseWorkspaceSwitch';
import { loadWorkspaceFacts, type WorkspaceFacts } from './loadWorkspaceFacts';
import { switchEpoch } from './switchEpoch';
import type { LaunchReads } from './launchReads';
import { loadLaunchAgents, type LaunchAgents } from './loadLaunchAgents';
import { firstWorkspacePaint } from '../boot/firstWorkspacePaint';
import * as mountHistory from '../project-mounts/workRecord/loadWorkspaceMountHistory';
import type { MountRecords, SessionMountHydration } from './sessionMountHydration';
import { writeHydration } from './writeHydration';
import { sessionAfterHydration } from './sessionAfterHydration';
import { boardPaintNav } from './boardPaintNav';
import { workspaceDetailPatchOf, type WorkspaceDetail } from './workspaceDetailPatchOf';
import { workspaceFactsPatchOf } from './workspaceFactsPatchOf';
import type { GetFn, SetFn } from './types';

type SnapshotParams = {
  readonly get: GetFn;
  readonly id: WorkspaceId;
  readonly isCurrent: () => boolean;
  readonly launch: LaunchReads | undefined;
};

type BoardSnapshot = {
  readonly touchedAt: IsoDateTime;
  readonly loadStartedAt: number;
  readonly liveRunIds: ReadonlySet<string>;
  readonly sessions: ReadonlyArray<Session>;
  readonly launchAgents: LaunchAgents;
  readonly kindOverridesFromDb: Record<string, AgentKind>;
  readonly facts: WorkspaceFacts | null;
  readonly factsError: string | null;
};

type DetailParams = {
  readonly get: GetFn;
  readonly id: WorkspaceId;
  readonly board: BoardSnapshot;
  readonly isCurrent: () => boolean;
  readonly launch: LaunchReads | undefined;
};

type KindOverridesParams = {
  readonly launchAgents: LaunchAgents;
};

type HydrateParams = {
  readonly session: Session;
  readonly rows: ReadonlyArray<SessionWorktree>;
  readonly projects: ReadonlyArray<Project>;
};

type UnverifiedParams = {
  readonly candidates: ReadonlyArray<SessionWorktree>;
};

type BackgroundVerifyParams = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly isCurrent: () => boolean;
  readonly projects: ReadonlyArray<Project>;
  readonly sessions: ReadonlyArray<Session>;
  readonly worktreesBySession: ReadonlyMap<SessionId, ReadonlyArray<SessionWorktree>>;
};

type VerifiedPatch = {
  readonly sessionId: SessionId;
  readonly hydration: SessionMountHydration;
};

type SwitchParams = {
  readonly id: WorkspaceId | null;
  readonly launch?: LaunchReads;
};

const SWITCH_KEY = 'workspace-switch';

const unverifiedRows = ({ candidates }: UnverifiedParams): ReadonlyArray<SessionWorktree> =>
  candidates.filter((candidate) => candidate.worktreePath !== null);

const hydrateSessionMounts = async ({
  session,
  rows,
  projects,
}: HydrateParams): Promise<SessionMountHydration> => {
  const mounts = buildSessionProjectMounts({ projects, rows });
  const hydration = hydrateWriteDestination({ mounts, storedMountId: session.activeMountId });
  if (hydration.kind === 'restored' || hydration.kind === 'repaired') {
    const isRepair =
      hydration.kind === 'repaired' || session.activeProjectId !== hydration.projectId;
    if (isRepair) {
      await updateSessionWriteDestination({
        db: tauriDatabase,
        sessionId: session.id,
        mountId: hydration.mountId,
      });
    }
    return {
      rows,
      mounts,
      activeMount: hydration.mountId,
      activeProject: hydration.projectId,
      branch: hydration.branch,
      repair: isRepair ? { mountId: hydration.mountId, projectId: hydration.projectId } : undefined,
      isActiveProjectInvalid: false,
    };
  }
  const hasKnownProject =
    session.activeProjectId != null &&
    mounts.some((mount) => mount.projectId === session.activeProjectId);
  const isActiveProjectInvalid =
    session.activeProjectId != null &&
    mounts.every((mount) => mount.projectId !== session.activeProjectId);
  if (isActiveProjectInvalid) {
    await updateSessionActiveProject({ db: tauriDatabase, id: session.id, projectId: null });
  }
  return {
    rows,
    mounts,
    activeMount: session.activeMountId ?? undefined,
    activeProject: hasKnownProject ? (session.activeProjectId ?? undefined) : undefined,
    branch: undefined,
    repair: undefined,
    isActiveProjectInvalid,
  };
};

const verifyWorkspaceInBackground = async ({
  set,
  get,
  isCurrent,
  projects,
  sessions,
  worktreesBySession,
}: BackgroundVerifyParams): Promise<void> => {
  const candidatesBySession = new Map(
    sessions.map((session) => [
      session.id,
      unverifiedRows({ candidates: worktreesBySession.get(session.id) ?? [] }),
    ]),
  );
  const { availableBySession } = await verifyWorkspaceWorktrees({ candidatesBySession, projects });
  if (!isCurrent()) {
    return;
  }
  const patches: Array<VerifiedPatch> = [];
  for (const session of sessions) {
    const available = availableBySession.get(session.id) ?? [];
    if (available.length === (candidatesBySession.get(session.id) ?? []).length) {
      continue;
    }
    const loaded = sessionById(get().sessions, session.id);
    if (loaded === undefined) {
      continue;
    }
    patches.push({
      sessionId: session.id,
      hydration: await hydrateSessionMounts({ session: loaded, rows: available, projects }),
    });
  }
  if (patches.length === 0 || !isCurrent()) {
    return;
  }
  const patchBySession = new Map(patches.map((patch) => [patch.sessionId, patch.hydration]));
  set((state) => {
    const records: MountRecords = {
      sessionWorktrees: { ...state.sessionWorktrees },
      sessionWorktreeRecords: { ...state.sessionWorktreeRecords },
      sessionProjectMounts: { ...state.sessionProjectMounts },
      sessionActiveProject: { ...state.sessionActiveProject },
      sessionActiveMount: { ...state.sessionActiveMount },
      sessionBranches: { ...state.sessionBranches },
    };
    for (const [sessionId, hydration] of patchBySession) {
      writeHydration({ records, sessionId, hydration });
    }
    return {
      ...records,
      sessionMounts: mountHistory.reseededMountsOf({
        state,
        mounts: records.sessionProjectMounts,
        sessionIds: [...patchBySession.keys()],
      }),
      sessions: state.sessions.map((session) => {
        const hydration = patchBySession.get(session.id);
        return hydration === undefined ? session : sessionAfterHydration({ session, hydration });
      }),
    };
  });
};

const kindOverridesOf = ({ launchAgents }: KindOverridesParams) => {
  const overrides: Record<string, AgentKind> = {};
  for (const runs of launchAgents.agentsBySession.values()) {
    for (const run of runs) {
      if (run.kind) {
        overrides[run.id] = storedAgentKind({ kind: run.kind });
      }
    }
  }
  return overrides;
};

const loadBoardSnapshot = async ({
  get,
  id,
  isCurrent,
  launch,
}: SnapshotParams): Promise<BoardSnapshot | null> => {
  const touchedAt = new Date().toISOString() as IsoDateTime;
  touchWorkspaceLastAccessed({ db: tauriDatabase, id }).catch(() => undefined);
  const loadStartedAt = performance.now();
  const loadedSessions = await listSessionsForWorkspace(tauriDatabase, id);
  const liveRunIds = launch === undefined ? await listLiveRunIds() : launch.liveRunIds;
  const recoveryNow = new Date().toISOString() as IsoDateTime;
  const sessions = await reconcileLoadedSessions({
    sessions: loadedSessions,
    liveRunIds,
    now: recoveryNow,
  });
  const sessionIds = sessions.map((s) => s.id);
  const launchAgents = await loadLaunchAgents({ sessionIds });
  const kindOverridesFromDb = kindOverridesOf({ launchAgents });
  const factsRead = await loadWorkspaceFacts({
    db: tauriDatabase,
    sessionIds,
    sessionPhaseRuns: Object.fromEntries(launchAgents.agentsBySession),
    kindOverride: { ...get().agentKindOverride, ...kindOverridesFromDb },
  })
    .then((facts) => ({ facts, factsError: facts.error }))
    .catch((error: unknown) => ({ facts: null, factsError: formatError(error) }));
  if (!isCurrent()) {
    return null;
  }
  return {
    touchedAt,
    loadStartedAt,
    liveRunIds,
    sessions,
    launchAgents,
    kindOverridesFromDb,
    ...factsRead,
  };
};

const loadWorkspaceDetail = async ({
  get,
  id,
  board,
  isCurrent,
  launch,
}: DetailParams): Promise<WorkspaceDetail | null> => {
  const { sessions, launchAgents, liveRunIds } = board;
  const sessionIds = sessions.map((s) => s.id);
  const projects =
    launch === undefined
      ? await listProjectsForWorkspace({ db: tauriDatabase, workspaceId: id })
      : launch.projects.filter((project) => project.workspaceId === id);
  const [worktreesBySession, externalTasks, history] = await Promise.all([
    listWorktreesForSessions(tauriDatabase, sessionIds),
    listExternalTasksForWorkspace({ db: tauriDatabase, workspaceId: id }),
    mountHistory.loadWorkspaceMountHistory({ projects, sessionIds }),
    get()
      .loadIntegrations(id)
      .catch(() => undefined),
  ]);
  if (!isCurrent()) {
    return null;
  }
  const hydrations = new Map<SessionId, SessionMountHydration>();
  const sessionPhaseRuns: Record<string, ReadonlyArray<Agent>> = {};
  const waitingTurns: Record<string, TurnState> = {};
  for (const s of sessions) {
    hydrations.set(
      s.id,
      await hydrateSessionMounts({
        session: s,
        rows: unverifiedRows({ candidates: worktreesBySession.get(s.id) ?? [] }),
        projects,
      }),
    );
    const reconciled = await Promise.all(
      (launchAgents.agentsBySession.get(s.id) ?? []).map((agent) =>
        reconcileLoadedAgent({ agent, liveRunIds }),
      ),
    );
    for (const { agent, waiting } of reconciled) {
      if (waiting !== null) {
        waitingTurns[agent.id] = waiting;
      }
    }
    sessionPhaseRuns[s.id] = reconciled.map(({ agent }) => agent);
  }
  const sessionExternalTasks: Record<string, SessionExternalTask[]> = {};
  for (const s of sessions) {
    sessionExternalTasks[s.id] = [];
  }
  for (const task of externalTasks) {
    sessionExternalTasks[task.sessionId] = [...(sessionExternalTasks[task.sessionId] ?? []), task];
  }
  if (!isCurrent()) {
    return null;
  }
  return {
    projects,
    hydrations,
    worktreesBySession,
    sessionPhaseRuns,
    waitingTurns,
    sessionExternalTasks,
    history,
  };
};

export const setCurrentWorkspace = (set: SetFn, get: GetFn) => {
  const latest = createLatestOnly();
  return async ({ id, launch }: SwitchParams) => {
    const claimed = latest.claim({ key: SWITCH_KEY });
    switchEpoch.value += 1;
    const isOpeningAnother = id != null && id !== get().currentWorkspaceId;
    const isSwitchShown =
      get().switchingToWorkspaceId !== null || get().workspaceSwitchError !== null;
    if (isOpeningAnother || isSwitchShown) {
      beginWorkspaceSwitch({ set, id: isOpeningAnother ? id : null });
    }
    const { stillRunning } = await stopWork({
      getState: get,
      scope: { kind: 'all' },
      reason: 'leave',
    });
    if (!claimed.isCurrent()) {
      return;
    }
    if (stillRunning > 0) {
      refuseWorkspaceSwitch({ set, get, id });
      return;
    }

    if (id != null) {
      clearPendingTurnEvents();
      if (isOpeningAnother) {
        set({
          ...clearedWorkspaceState(),
          currentWorkspaceId: id,
          openHomeWorkspaceId: id,
          switchingToWorkspaceId: id,
          workspaceSwitchError: null,
        });
      }
      let board: BoardSnapshot | null = null;
      try {
        board = await loadBoardSnapshot({ get, id, isCurrent: claimed.isCurrent, launch });
      } catch (error) {
        if (claimed.isCurrent()) {
          failWorkspaceSwitch({ set, id, message: formatError(error) });
          firstWorkspacePaint.open();
        }
        return;
      }
      if (board === null || !claimed.isCurrent()) {
        return;
      }
      const { touchedAt, loadStartedAt, sessions, launchAgents, kindOverridesFromDb, facts } =
        board;
      clearPendingTurnEvents();
      set((state) => ({
        ...clearedWorkspaceState(),
        currentWorkspaceId: id,
        openHomeWorkspaceId: id,
        switchingToWorkspaceId: null,
        workspaceSwitchError: null,
        workspaces: state.workspaces.map((w) =>
          w.id === id ? { ...w, lastAccessedAt: touchedAt } : w,
        ),
        sessions,
        sessionPhaseRuns: Object.fromEntries(
          sessions.map((s) => [s.id, launchAgents.agentsBySession.get(s.id) ?? []]),
        ),
        lightAgentSessions: launchAgents.lightAgentSessions,
        agentKindOverride: { ...state.agentKindOverride, ...kindOverridesFromDb },
        ...(facts === null ? {} : workspaceFactsPatchOf({ state, facts, now: Date.now() })),
        workspaceFactsError: board.factsError,
        boardReady: true,
      }));
      console.log(
        `[perf] workspace:firstPaint ${(performance.now() - loadStartedAt).toFixed(0)}ms`,
      );
      const baseline = get();
      boardPaintNav.mark({ state: baseline });
      let detail: WorkspaceDetail | null = null;
      try {
        detail = await loadWorkspaceDetail({
          get,
          id,
          board,
          isCurrent: claimed.isCurrent,
          launch,
        });
      } catch (error) {
        if (claimed.isCurrent()) {
          failWorkspaceSwitch({ set, id, message: formatError(error) });
          firstWorkspacePaint.open();
        }
        return;
      }
      if (detail === null || !claimed.isCurrent()) {
        return;
      }
      const { projects, hydrations, worktreesBySession } = detail;
      const hydratedSessions = sessions.map((session) => {
        const hydration = hydrations.get(session.id);
        return hydration === undefined ? session : sessionAfterHydration({ session, hydration });
      });
      set((state) => workspaceDetailPatchOf({ state, baseline, id, detail }));
      for (const runs of Object.values(detail.sessionPhaseRuns)) {
        for (const agent of runs) {
          const turn = reattachableTurn({ agent });
          if (turn !== null) {
            void reattachLiveTurn({ set, get, ...turn }).catch((error) =>
              console.error('reattach live turn failed', error),
            );
          }
        }
      }
      firstWorkspacePaint.open();
      workspaceVerification.track({
        promise: verifyWorkspaceInBackground({
          set,
          get,
          isCurrent: claimed.isCurrent,
          projects,
          sessions: hydratedSessions,
          worktreesBySession,
        }),
      });

      void get()
        .loadDormantSpend(id)
        .catch(() => undefined);
      void (async (): Promise<void> => {
        const tWsDefer = performance.now();
        const [
          workspaceSummary,
          providerSummaries,
          providerBudgetStatus,
          budgetAlerts,
          phaseTemplates,
          stepLibrary,
        ] = await Promise.all([
          summarizeWorkspaceTelemetry(tauriDatabase, id).catch(() => null),
          summarizeWorkspaceProviderTelemetry(tauriDatabase, id).catch(() => []),
          loadCurrentProviderBudgetStatuses(),
          invokeBudgetAlertsList().catch(() => []),
          invokeWorkflowList(id).catch(() => []),
          invokeStepDefList(id).catch(() => []),
        ]);
        if (!claimed.isCurrent()) {
          return;
        }
        const workflowById = new Map(phaseTemplates.map((t) => [t.id, t]));
        const extraById = new Map<string, Workflow>();
        const needBackfill = get().sessions.filter((s) =>
          s.workflowRuns.some((r) => !workflowById.has(r.workflowId)),
        );
        await Promise.all(
          needBackfill.map(async (s) => {
            const attached = await invokeWorkflowsForSession(s.id).catch(() => []);
            for (const wf of attached) {
              if (!workflowById.has(wf.id)) {
                extraById.set(wf.id, wf);
              }
            }
          }),
        );
        if (!claimed.isCurrent()) {
          return;
        }
        const resolveById = new Map<string, Workflow>([...workflowById, ...extraById]);
        const sessionWorkflows: Record<string, ReadonlyArray<Workflow>> = {};
        for (const s of get().sessions) {
          const attached = [...new Set(s.workflowRuns.map((r) => r.workflowId))]
            .map((wid) => resolveById.get(wid) ?? null)
            .filter((w): w is Workflow => w !== null);
          sessionWorkflows[s.id] = attached;
        }
        const mergedTemplates = [...phaseTemplates, ...extraById.values()];
        set((state) => ({
          sessionWorkflows,
          workspaceSummary,
          providerSpendBreakdown: buildProviderSpendBreakdown(providerSummaries),
          providerBudgetStatus,
          budgetAlerts,
          phaseTemplates: { ...state.phaseTemplates, [id]: mergedTemplates },
          stepLibrary: { ...state.stepLibrary, [id]: stepLibrary },
        }));
        void resumeInterruptedAgents({ get }).catch((error) =>
          console.error('resume interrupted agents failed', error),
        );
        for (const session of get().sessions) {
          const hasQueuedChain = session.workflowRuns.some(
            (run) =>
              run.discardedAt == null &&
              run.triggerMode === 'after_run' &&
              run.chainAfterId != null,
          );
          if (!hasQueuedChain) {
            continue;
          }
          void get().maybeAutoAdvanceWorkflow(session.id);
        }
        console.log(`[perf] workspace:deferred ${(performance.now() - tWsDefer).toFixed(0)}ms`);
      })();
      void get().loadWorkspaceOverrides(id);
    }
    if (id == null) {
      clearPendingTurnEvents();
      set({
        ...clearedWorkspaceState(),
        currentWorkspaceId: null,
        providerSpendBreakdown: [],
        providerBudgetStatus: {},
      });
    }
    if (isMainWindow()) {
      void dbSetSetting(tauriDatabase, SETTING_LAST_WORKSPACE_ID, id ?? '');
      void dbSetSetting(tauriDatabase, SETTING_LAST_SESSION_ID, '');
    }
    void get().refreshUnreadWorkspaces();
  };
};

import type {
  Agent,
  IsoDateTime,
  Project,
  Session,
  SessionExternalTask,
  SessionId,
  TurnState,
  WorkspaceId,
} from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import {
  listExternalTasksForWorkspace,
  listProjectsForWorkspace,
  listSessionBranchMarks,
  listSessionsForWorkspace,
  listWorktreesForSessions,
  setSetting as dbSetSetting,
  summarizeWorkspaceProviderTelemetry,
  summarizeWorkspaceTelemetry,
  touchWorkspaceLastAccessed,
  updateSessionActiveProject,
  updateSessionWriteDestination,
} from '@goodboy/db';
import type { SessionBranchMark, SessionWorktree } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { listLiveRunIds } from '../../../features/chat/turn';
import { isMainWindow } from '../../../features/workspace/window';
import { invokeBudgetAlertsList } from '../../../features/budget/budget';
import { invokeWorkflowList, invokeStepDefList } from '../../../features/workflows/workflows';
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
import { slotWithGrid } from '../drawer/slotWithGrid';
import { clearedWorkspaceState } from './clearedWorkspaceState';
import { failWorkspaceSwitch } from './failWorkspaceSwitch';
import { refuseWorkspaceSwitch } from './refuseWorkspaceSwitch';
import { loadWorkspaceFacts, type WorkspaceFacts } from './loadWorkspaceFacts';
import { switchEpoch } from './switchEpoch';
import type { LaunchReads } from './launchReads';
import { loadLaunchAgents, type LaunchAgents } from './loadLaunchAgents';
import { firstWorkspacePaint } from '../boot/firstWorkspacePaint';
import * as mountHistory from '../project-mounts/workRecord/loadWorkspaceMountHistory';
import type { SessionMountHydration } from './sessionMountHydration';
import { sessionAfterHydration } from './sessionAfterHydration';
import { verifiedMountsPatchOf } from './verifiedMountsPatchOf';
import { attachedWorkflowsOf } from './attachedWorkflowsOf';
import { boardPaintNav } from './boardPaintNav';
import { unplacedSessionsOf } from './unplacedSessionsOf';
import { workspaceDetailPatchOf, type WorkspaceDetail } from './workspaceDetailPatchOf';
import { workspaceFactsPatchOf } from './workspaceFactsPatchOf';
import type { GetFn, SetFn } from './types';

type DetailSource = {
  readonly sessions: ReadonlyArray<Session>;
  readonly agentsBySession: ReadonlyMap<string, ReadonlyArray<Agent>>;
  readonly readLiveRunIds: () => Promise<ReadonlySet<string>>;
};

type DetailParams = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly id: WorkspaceId;
  readonly source: DetailSource;
  readonly isCurrent: () => boolean;
  readonly launch: LaunchReads | undefined;
};

type LoadParams = {
  readonly get: GetFn;
  readonly id: WorkspaceId;
  readonly source: DetailSource;
  readonly isCurrent: () => boolean;
  readonly launch: LaunchReads | undefined;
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
  set((state) => verifiedMountsPatchOf({ state, patchBySession }));
};

const loadWorkspaceDetail = async ({
  get,
  id,
  source,
  isCurrent,
  launch,
}: LoadParams): Promise<WorkspaceDetail | null> => {
  const { sessions, agentsBySession } = source;
  const sessionIds = sessions.map((s) => s.id);
  const liveRunIds = await source.readLiveRunIds();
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
      (agentsBySession.get(s.id) ?? []).map((agent) => reconcileLoadedAgent({ agent, liveRunIds })),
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

const openWorkspaceDetail = async ({
  set,
  get,
  id,
  source,
  isCurrent,
  launch,
}: DetailParams): Promise<void> => {
  const baseline = get();
  let detail: WorkspaceDetail | null = null;
  try {
    detail = await loadWorkspaceDetail({ get, id, source, isCurrent, launch });
  } catch (error) {
    if (isCurrent()) {
      set({
        workspaceDetailError: { workspaceId: id, message: formatError(error) },
        unplacedSessions: new Map(),
      });
    }
    return;
  }
  if (detail === null || !isCurrent()) {
    return;
  }
  const { projects, hydrations, worktreesBySession } = detail;
  const hydratedSessions = source.sessions.map((session) => {
    const hydration = hydrations.get(session.id);
    return hydration === undefined ? session : sessionAfterHydration({ session, hydration });
  });
  set((state) => ({
    ...workspaceDetailPatchOf({ state, baseline, id, detail }),
    workspaceDetailError: null,
    unplacedSessions: new Map(),
  }));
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
  workspaceVerification.track({
    promise: verifyWorkspaceInBackground({
      set,
      get,
      isCurrent,
      projects,
      sessions: hydratedSessions,
      worktreesBySession,
    }),
  });
};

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
  readonly branchMarks: ReadonlyArray<SessionBranchMark> | null;
  readonly kindOverridesFromDb: Record<string, AgentKind>;
  readonly facts: WorkspaceFacts | null;
  readonly factsError: string | null;
};

type KindOverridesParams = {
  readonly launchAgents: LaunchAgents;
};

type SwitchParams = {
  readonly id: WorkspaceId | null;
  readonly launch?: LaunchReads;
  readonly isDetailRetry?: boolean;
};

const SWITCH_KEY = 'workspace-switch';

const DETAIL_RETRY_KEY = 'workspace-detail-retry';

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
  const [launchAgents, branchMarks] = await Promise.all([
    loadLaunchAgents({ sessionIds }),
    listSessionBranchMarks({ db: tauriDatabase, sessionIds }).catch((error: unknown) => {
      console.error('read which sessions have a pull request failed', error);
      return null;
    }),
  ]);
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
    branchMarks,
    kindOverridesFromDb,
    ...factsRead,
  };
};

export const setCurrentWorkspace = (set: SetFn, get: GetFn) => {
  const latest = createLatestOnly();
  return async ({ id, launch, isDetailRetry = false }: SwitchParams) => {
    if (isDetailRetry) {
      const failed = get().workspaceDetailError;
      if (id === null || failed?.workspaceId !== id) {
        return;
      }
      const retry = latest.claim({ key: DETAIL_RETRY_KEY });
      const epoch = switchEpoch.value;
      const shown = get();
      await openWorkspaceDetail({
        set,
        get,
        id,
        source: {
          sessions: shown.sessions,
          agentsBySession: new Map(Object.entries(shown.sessionPhaseRuns)),
          readLiveRunIds: listLiveRunIds,
        },
        isCurrent: () => retry.isCurrent() && epoch === switchEpoch.value,
        launch: undefined,
      });
      return;
    }
    const claimed = latest.claim({ key: SWITCH_KEY });
    switchEpoch.value += 1;
    const isOpeningAnother = id != null && id !== get().currentWorkspaceId;
    if (get().heldAnswers.length > 0 && (isOpeningAnother || id == null)) {
      await get().settleHeldAnswers();
      if (!claimed.isCurrent()) {
        return;
      }
    }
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
      firstWorkspacePaint.open();
      return;
    }

    if (id != null) {
      clearPendingTurnEvents();
      if (isOpeningAnother) {
        set({
          ...clearedWorkspaceState(),
          currentWorkspaceId: id,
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
        ...slotWithGrid({
          drawer: null,
          back: null,
          grid: state.drawerGrid,
          knownSessionIds: new Set(sessions.map((session) => session.id)),
        }),
        currentWorkspaceId: id,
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
        unplacedSessions: unplacedSessionsOf({
          sessions,
          agentsBySession: launchAgents.agentsBySession,
          openQuestions: facts?.sessionOpenQuestions ?? {},
          branchMarks: board.branchMarks,
        }),
        boardReady: true,
      }));
      console.log(
        `[perf] workspace:firstPaint ${(performance.now() - loadStartedAt).toFixed(0)}ms`,
      );
      boardPaintNav.mark({ state: get() });
      await openWorkspaceDetail({
        set,
        get,
        id,
        source: {
          sessions,
          agentsBySession: launchAgents.agentsBySession,
          readLiveRunIds: () => Promise.resolve(board.liveRunIds),
        },
        isCurrent: claimed.isCurrent,
        launch,
      });
      if (!claimed.isCurrent()) {
        return;
      }
      firstWorkspacePaint.open();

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
        const { sessionWorkflows, mergedTemplates } = await attachedWorkflowsOf({
          get,
          phaseTemplates,
        });
        if (!claimed.isCurrent()) {
          return;
        }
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
        void get().openLimitStops({ workspaceId: id });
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
      firstWorkspacePaint.open();
    }
    if (isMainWindow()) {
      void dbSetSetting(tauriDatabase, SETTING_LAST_WORKSPACE_ID, id ?? '');
      void dbSetSetting(tauriDatabase, SETTING_LAST_SESSION_ID, '');
    }
    void get().refreshUnreadWorkspaces();
  };
};

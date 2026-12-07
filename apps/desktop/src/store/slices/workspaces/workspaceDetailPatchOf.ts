import {
  brandId,
  type Agent,
  type Project,
  type SessionExternalTask,
  type SessionId,
  type TurnState,
  type WorkspaceId,
} from '@goodboy/types';
import type { SessionWorktree } from '@goodboy/db';
import type { AppState } from '../../types';
import * as mountHistory from '../project-mounts/workRecord/loadWorkspaceMountHistory';
import { selectSessionById } from '../sessions/selectSessionById';
import { sessionAfterHydration } from './sessionAfterHydration';
import type { MountRecords, SessionMountHydration } from './sessionMountHydration';
import { writeHydration } from './writeHydration';

export type WorkspaceDetail = {
  readonly projects: ReadonlyArray<Project>;
  readonly hydrations: ReadonlyMap<SessionId, SessionMountHydration>;
  readonly worktreesBySession: ReadonlyMap<SessionId, ReadonlyArray<SessionWorktree>>;
  readonly sessionPhaseRuns: Record<string, ReadonlyArray<Agent>>;
  readonly waitingTurns: Record<string, TurnState>;
  readonly sessionExternalTasks: Record<string, SessionExternalTask[]>;
  readonly history: mountHistory.WorkspaceMountHistory;
};

type Params = {
  readonly state: AppState;
  readonly baseline: AppState;
  readonly id: WorkspaceId;
  readonly detail: WorkspaceDetail;
};

type MergeRunsParams = {
  readonly current: Readonly<Record<string, ReadonlyArray<Agent>>>;
  readonly baseline: Readonly<Record<string, ReadonlyArray<Agent>>>;
  readonly reconciled: Readonly<Record<string, ReadonlyArray<Agent>>>;
};

const mergedRunsOf = ({ current, baseline, reconciled }: MergeRunsParams) => {
  const merged: Record<string, ReadonlyArray<Agent>> = { ...current };
  for (const [sessionId, runs] of Object.entries(reconciled)) {
    if (current[sessionId] !== baseline[sessionId]) {
      continue;
    }
    const byId = new Map(runs.map((run) => [run.id, run]));
    merged[sessionId] = (current[sessionId] ?? runs).map((run) => byId.get(run.id) ?? run);
  }
  return merged;
};

type SessionParams = {
  readonly state: AppState;
  readonly baseline: AppState;
  readonly sessionId: SessionId;
};

const MOUNT_KEYS = [
  'sessionWorktrees',
  'sessionWorktreeRecords',
  'sessionProjectMounts',
  'sessionActiveProject',
  'sessionActiveMount',
  'sessionBranches',
] as const satisfies ReadonlyArray<keyof MountRecords>;

const isSessionUntouched = ({ state, baseline, sessionId }: SessionParams): boolean =>
  MOUNT_KEYS.every((key) => state[key]?.[sessionId] === baseline[key]?.[sessionId]) &&
  selectSessionById(state, sessionId) === selectSessionById(baseline, sessionId);

type MergeProjectsParams = {
  readonly state: AppState;
  readonly baseline: AppState;
  readonly id: WorkspaceId;
  readonly loaded: ReadonlyArray<Project>;
};

const mergedProjectsOf = ({ state, baseline, id, loaded }: MergeProjectsParams): Project[] => {
  const before = new Map(
    baseline.projects
      .filter((project) => project.workspaceId === id)
      .map((project) => [project.id, project]),
  );
  const loadedById = new Map(loaded.map((project) => [project.id, project]));
  const kept = state.projects.flatMap((project) => {
    if (project.workspaceId !== id || before.get(project.id) !== project) {
      return [project];
    }
    const fresh = loadedById.get(project.id);
    return fresh === undefined ? [] : [fresh];
  });
  const keptIds = new Set(state.projects.map((project) => project.id));
  const added = loaded.filter((project) => !before.has(project.id) && !keptIds.has(project.id));
  return [...kept, ...added];
};

type MergeTasksParams = {
  readonly state: AppState;
  readonly baseline: AppState;
  readonly loaded: Record<string, SessionExternalTask[]>;
};

type TaskKeyParams = {
  readonly task: SessionExternalTask;
};

const taskKeyOf = ({ task }: TaskKeyParams): string => `${task.provider}:${task.externalId}`;

const mergedTasksOf = ({ state, baseline, loaded }: MergeTasksParams) => {
  const merged: Record<SessionId, ReadonlyArray<SessionExternalTask>> = {
    ...state.sessionExternalTasks,
  };
  for (const [key, tasks] of Object.entries(loaded)) {
    const sessionId = brandId<SessionId>({ value: key });
    const current = state.sessionExternalTasks[sessionId];
    if (current === undefined || current === baseline.sessionExternalTasks[sessionId]) {
      merged[sessionId] = tasks;
      continue;
    }
    const known = new Set(current.map((task) => taskKeyOf({ task })));
    merged[sessionId] = [...current, ...tasks.filter((task) => !known.has(taskKeyOf({ task })))];
  }
  return merged;
};

export const workspaceDetailPatchOf = ({
  state,
  baseline,
  id,
  detail,
}: Params): Partial<AppState> => {
  const { history } = detail;
  const hydrations = new Map(
    [...detail.hydrations].filter(([sessionId]) =>
      isSessionUntouched({ state, baseline, sessionId }),
    ),
  );
  const records: MountRecords = {
    sessionWorktrees: { ...state.sessionWorktrees },
    sessionWorktreeRecords: { ...state.sessionWorktreeRecords },
    sessionProjectMounts: { ...state.sessionProjectMounts },
    sessionActiveProject: { ...state.sessionActiveProject },
    sessionActiveMount: { ...state.sessionActiveMount },
    sessionBranches: { ...state.sessionBranches },
  };
  for (const [sessionId, hydration] of hydrations) {
    writeHydration({ records, sessionId, hydration });
  }
  return {
    ...records,
    projects: mergedProjectsOf({ state, baseline, id, loaded: detail.projects }),
    sessions: state.sessions.map((session) => {
      const hydration = hydrations.get(session.id);
      return hydration === undefined ? session : sessionAfterHydration({ session, hydration });
    }),
    sessionPhaseRuns: mergedRunsOf({
      current: state.sessionPhaseRuns,
      baseline: baseline.sessionPhaseRuns,
      reconciled: detail.sessionPhaseRuns,
    }),
    agentTurnState: { ...detail.waitingTurns, ...state.agentTurnState },
    sessionExternalTasks: mergedTasksOf({ state, baseline, loaded: detail.sessionExternalTasks }),
    ...mountHistory.mountHistoryPatchOf({ state, mounts: records.sessionProjectMounts, history }),
  };
};

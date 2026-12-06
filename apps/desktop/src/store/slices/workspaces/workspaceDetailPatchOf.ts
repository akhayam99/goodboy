import type {
  Agent,
  Project,
  SessionExternalTask,
  SessionId,
  TurnState,
  WorkspaceId,
} from '@goodboy/types';
import type { SessionWorktree } from '@goodboy/db';
import type { AppState } from '../../types';
import * as mountHistory from '../project-mounts/workRecord/loadWorkspaceMountHistory';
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
  readonly id: WorkspaceId;
  readonly detail: WorkspaceDetail;
};

type MergeRunsParams = {
  readonly current: Readonly<Record<string, ReadonlyArray<Agent>>>;
  readonly reconciled: Readonly<Record<string, ReadonlyArray<Agent>>>;
};

const mergedRunsOf = ({ current, reconciled }: MergeRunsParams) => {
  const merged: Record<string, ReadonlyArray<Agent>> = { ...current };
  for (const [sessionId, runs] of Object.entries(reconciled)) {
    const byId = new Map(runs.map((run) => [run.id, run]));
    merged[sessionId] = (current[sessionId] ?? runs).map((run) => byId.get(run.id) ?? run);
  }
  return merged;
};

export const workspaceDetailPatchOf = ({ state, id, detail }: Params): Partial<AppState> => {
  const { projects, hydrations, history } = detail;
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
    projects: [...state.projects.filter((project) => project.workspaceId !== id), ...projects],
    sessions: state.sessions.map((session) => {
      const hydration = hydrations.get(session.id);
      return hydration === undefined ? session : sessionAfterHydration({ session, hydration });
    }),
    sessionPhaseRuns: mergedRunsOf({
      current: state.sessionPhaseRuns,
      reconciled: detail.sessionPhaseRuns,
    }),
    agentTurnState: { ...detail.waitingTurns, ...state.agentTurnState },
    sessionExternalTasks: { ...detail.sessionExternalTasks, ...state.sessionExternalTasks },
    ...mountHistory.mountHistoryPatchOf({ state, mounts: records.sessionProjectMounts, history }),
  };
};

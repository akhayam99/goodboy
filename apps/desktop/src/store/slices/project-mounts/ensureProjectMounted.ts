import { listWorktreesForSession } from '@goodboy/db';
import type { MountId, Session, SessionId, SessionProjectMount } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { createDedupeByKey } from '../../../shared/utils/createDedupeByKey';
import type { AppState } from '../../types';
import { commitWriteDestination } from './commitWriteDestination';
import { createProjectMount, withWorktreeRecord } from './createProjectMount';
import { withMountLock } from './mountLocks';
import { mountViewPatch } from './mountViewPatch';
import { recoverSoleMount } from './recoverSoleMount';
import { selectSelectedMountId } from './selectedMountId';
import { selectWritableMounts } from './selectors';
import type { EnsureProjectMountedInput, EnsureProjectMountedResult, GetFn, SetFn } from './types';
import { sessionById } from '../sessions/sessionIndex';
import { projectById } from '../projects/projectIndex';
import { FIRST_LAP_REFUSAL, isProjectInFirstLap } from '../bootstrap/firstLap';

const inFlight = createDedupeByKey<EnsureProjectMountedResult>();

type SessionParams = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
};

const sessionOf = ({ get, sessionId }: SessionParams): Session => {
  const session =
    sessionById(get().sessions, sessionId) ??
    Object.values(get().archivedSessions)
      .flat()
      .find((candidate) => candidate.id === sessionId);
  if (session === undefined) {
    throw new Error(`session not found: ${sessionId}`);
  }
  return session;
};

type DestinationParams = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly sessionId: SessionId;
};

const persistSoleDestination = async ({
  set,
  get,
  sessionId,
}: DestinationParams): Promise<void> => {
  if (selectSelectedMountId({ state: get(), sessionId }) !== null) {
    return;
  }
  const sole = recoverSoleMount({ mounts: selectWritableMounts({ state: get(), sessionId }) });
  if (sole === null) {
    return;
  }
  await commitWriteDestination({ set, sessionId, mount: sole, previousSelection: 'held' });
};

export const ensureProjectMounted = (set: SetFn, get: GetFn) => {
  const run = async ({
    sessionId,
    projectId,
    reason,
    taskIdentifiers,
    mountId: plannedMountId,
    requestId,
    branch,
    dirName,
    restore,
    isReadyForAgent,
  }: EnsureProjectMountedInput): Promise<EnsureProjectMountedResult> => {
    const trimmedReason = reason.trim();
    if (trimmedReason === '') {
      throw new Error('materializing a project requires a reason');
    }
    const session = sessionOf({ get, sessionId });
    const project = projectById(get().projects, projectId);
    if (project === undefined || project.workspaceId !== session.workspaceId) {
      throw new Error(`project not found in this workspace: ${projectId}`);
    }
    const known = (get().sessionProjectMounts[sessionId] ?? []).filter(
      (mount) => mount.projectId === projectId,
    );
    if (known.length > 0) {
      return {
        status: 'already-mounted',
        mountIds: known.map((mount) => mount.mountId),
      };
    }
    if (isProjectInFirstLap({ state: get(), projectId })) {
      throw new Error(FIRST_LAP_REFUSAL);
    }
    const rows = await listWorktreesForSession(tauriDatabase, sessionId);
    const persistedRows = rows.filter((row) => row.projectId === projectId);
    if (persistedRows.length > 0) {
      const adopted: ReadonlyArray<SessionProjectMount> = persistedRows.map((row) => ({
        mountId: row.id as MountId,
        sessionId,
        projectId,
        mountName: row.mountName ?? project.name,
        worktreePath: row.worktreePath,
        lastWorktreePath: row.worktreePath,
        repoRoot: project.rootPath,
        branch: row.branch,
        baseBranch: project.baseBranch ?? null,
        parallelIndex: row.parallelIndex,
        isAttached: true,
        diskState: 'present',
        revision: row.revision ?? 0,
      }));
      set((state) => {
        const views = adopted.reduce<Partial<Pick<AppState, 'sessionMounts'>>>(
          (patch, mount) => ({
            ...patch,
            ...mountViewPatch({
              state: { sessionMounts: patch.sessionMounts ?? state.sessionMounts },
              sessionId,
              mount,
            }),
          }),
          {},
        );
        return {
          sessionProjectMounts: {
            ...state.sessionProjectMounts,
            [sessionId]: [...(state.sessionProjectMounts[sessionId] ?? []), ...adopted],
          },
          sessionWorktrees: {
            ...state.sessionWorktrees,
            [sessionId]: [
              ...(state.sessionWorktrees[sessionId] ?? []),
              ...adopted.map((mount) => mount.worktreePath),
            ],
          },
          sessionWorktreeRecords: persistedRows.reduce(
            (current, record) => withWorktreeRecord({ current, sessionId, record }),
            state.sessionWorktreeRecords,
          ),
          ...views,
        };
      });
      await persistSoleDestination({ set, get, sessionId });
      return {
        status: 'already-mounted',
        mountIds: adopted.map((mount) => mount.mountId),
      };
    }
    if (project.kind === 'folder') {
      return { status: 'in-place', mountIds: [] };
    }
    const mountId = plannedMountId ?? (crypto.randomUUID() as MountId);
    const created = await withMountLock({
      key: `session:${sessionId}`,
      run: async () => {
        const allocated = await listWorktreesForSession(tauriDatabase, sessionId);
        return createProjectMount({
          set,
          get,
          session,
          project,
          mountId,
          requestId: requestId ?? mountId,
          reason: trimmedReason,
          parallelIndex: allocated.reduce((max, row) => Math.max(max, row.parallelIndex), 0) + 1,
          ...(taskIdentifiers === undefined ? {} : { taskIdentifiers }),
          ...(branch === undefined ? {} : { branch }),
          ...(dirName === undefined ? {} : { dirName }),
          ...(restore === undefined ? {} : { restore }),
          ...(isReadyForAgent === true ? { isReadyForAgent } : {}),
        });
      },
    });
    await created.ready;
    await persistSoleDestination({ set, get, sessionId });
    const { mount } = created;
    return { status: 'created', createdMountId: mount.mountId, mountIds: [mount.mountId] };
  };
  return async (input: EnsureProjectMountedInput): Promise<EnsureProjectMountedResult> => {
    const key = `${input.sessionId}:${input.projectId}`;
    return inFlight.run({ key, task: () => run(input) });
  };
};

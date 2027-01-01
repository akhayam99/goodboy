import type {
  IsoDateTime,
  MountDiskState,
  Project,
  RetainedWorktreePath,
  SessionId,
  SessionMount,
  WorkspaceId,
} from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import {
  detachSessionMounts,
  listAgentsForSessions,
  listOpenQuestionsForSession,
  listSessionMounts,
  purgeSessionForDelete,
  type MountDetachment,
} from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { CommandError } from '../../../shared/lib/invokeCommand';
import { storedQuestionDrafts } from '../../../features/context/storedQuestionDrafts';
import { storedAgentDraft } from '../agents/storedAgentDraft';
import {
  removeSessionDirectory,
  scratchDirRemove,
  tidyRepoGoodboyDir,
} from '../../../features/worktree/worktree';
import { USED_BY_PROJECT_REASON } from '../../../features/worktree/usedByProjectReason';
import { isBranchlessSession } from '../../../shared/utils/isBranchlessSession';
import { purgeSessionFileVersions } from '../file-versions/persistFinalizedFileVersions';
import { dropPendingTurnEvents } from '../transcripts/buffer';
import { cleanupMountDirectory } from '../mount-cleanup';
import { forgetMaterializationSeed } from './materializationSeeds';
import { touchArchivedCache } from '../summaries/archivedCacheVersion';
import type { GetFn, SetFn } from './types';
import { sessionById } from './sessionIndex';
import { stopSessionForDelete } from './stopSessionForDelete';
import { stopStoredRuns } from './stopStoredRuns';
import { projectById } from '../projects/projectIndex';
import { slotAfterSessionGone } from '../drawer/slotAfterSessionGone';
import { parentFolderOf } from '../../../shared/utils/nativePath/parentFolderOf';

type RemovePersistedDirectoryParams = {
  readonly sessionId: SessionId;
  readonly path: string;
};

const removePersistedDirectory = async ({
  sessionId,
  path,
}: RemovePersistedDirectoryParams): Promise<void> => {
  if (parentFolderOf({ path }) === null) {
    throw new Error(`session path has no parent: ${path}`);
  }
  await removeSessionDirectory({ sessionId, path });
};

type RetainParams = {
  readonly mount: SessionMount;
  readonly worktreePath: string;
  readonly repoRoot: string;
  readonly workspaceId: WorkspaceId;
  readonly now: IsoDateTime;
};

const toRetained = ({
  mount,
  worktreePath,
  repoRoot,
  workspaceId,
  now,
}: RetainParams): RetainedWorktreePath => ({
  id: crypto.randomUUID(),
  workspaceId,
  projectId: mount.projectId,
  sourceSessionId: mount.sessionId,
  sourceMountId: mount.id,
  repoRoot,
  worktreePath,
  branch: mount.branch,
  reason: 'session_delete',
  lastCheckedAt: now,
  createdAt: now,
  updatedAt: now,
});

type ResolveParams = {
  readonly projects: ReadonlyArray<Project>;
  readonly mount: SessionMount;
};

type OrderParams = {
  readonly projects: ReadonlyArray<Project>;
  readonly mounts: ReadonlyArray<SessionMount>;
};

const resolveProject = ({ projects, mount }: ResolveParams): Project | undefined => {
  const byId = projectById(projects, mount.projectId);
  if (byId !== undefined) {
    return byId;
  }
  return mount.projectId === null
    ? projects.find((candidate) => candidate.name === mount.mountName)
    : undefined;
};

const worktreesFirst = ({ projects, mounts }: OrderParams): ReadonlyArray<SessionMount> => {
  const isWorktree = new Map(
    mounts.map((mount) => [mount.id, resolveProject({ projects, mount })?.kind === 'repo']),
  );
  return [
    ...mounts.filter((mount) => isWorktree.get(mount.id) === true),
    ...mounts.filter((mount) => isWorktree.get(mount.id) !== true),
  ];
};

export const deleteTask = (set: SetFn, get: GetFn) => {
  return async (sessionId: SessionId) => {
    const session =
      sessionById(get().sessions, sessionId) ??
      Object.values(get().archivedSessions)
        .flat()
        .find((s) => s.id === sessionId);
    if (!session) {
      throw new Error(`session not found: ${sessionId}`);
    }
    await stopSessionForDelete({ get, sessionId });
    await get()
      .closeSessionTerminals(sessionId)
      .catch(() => undefined);
    await get().closeBrowserSessionTabs({ sessionId, end: 'deleted' });
    const mounts = await listSessionMounts({ db: tauriDatabase, sessionId });
    const isBranchless = isBranchlessSession({
      branch: get().sessionBranches[sessionId],
    });
    const cleanupFailures: unknown[] = [];
    const retained: Array<RetainedWorktreePath> = [];
    const detached: Array<MountDetachment> = [];
    const nowIso = new Date().toISOString() as IsoDateTime;
    const projects = get().projects.filter(
      (project) => project.workspaceId === session.workspaceId,
    );
    for (const mount of worktreesFirst({ projects, mounts })) {
      const worktreePath = mount.worktreePath;
      if (worktreePath === null) {
        continue;
      }
      const project = resolveProject({ projects, mount });
      const repoRoot = project?.rootPath ?? '';
      const keep = (error: unknown, diskState: MountDiskState) => {
        cleanupFailures.push(error);
        detached.push({ mountId: mount.id, diskState });
        retained.push(
          toRetained({
            mount,
            worktreePath,
            repoRoot,
            workspaceId: session.workspaceId,
            now: nowIso,
          }),
        );
      };
      if (project?.kind !== 'repo') {
        try {
          await removePersistedDirectory({ sessionId, path: worktreePath });
          detached.push({ mountId: mount.id, diskState: 'removed' });
        } catch (error) {
          if (error instanceof CommandError && error.kind === 'project_folder') {
            detached.push({ mountId: mount.id, diskState: 'present' });
            continue;
          }
          keep(error, 'present');
        }
        continue;
      }
      const result = await cleanupMountDirectory({
        get,
        target: {
          sessionId,
          mountId: mount.id,
          projectId: mount.projectId,
          repoRoot,
          worktreePath,
          branch: mount.branch,
          diskState: mount.diskState,
          isRepoProject: true,
        },
      });
      const decision = result.decision;
      if (decision.kind === 'kept' && decision.reason === USED_BY_PROJECT_REASON) {
        detached.push({ mountId: mount.id, diskState: result.diskState });
        continue;
      }
      switch (decision.kind) {
        case 'kept':
        case 'failed':
          keep(new Error(`${worktreePath}: ${decision.reason}`), result.diskState);
          continue;
        case 'removed':
        case 'missing':
          break;
        default: {
          const exhaustive: never = decision;
          throw exhaustive;
        }
      }
      detached.push({ mountId: mount.id, diskState: result.diskState });
      await tidyRepoGoodboyDir({ repoPath: repoRoot }).catch(() => undefined);
    }
    try {
      await scratchDirRemove({ sessionId });
    } catch {
      console.error(`scratch directory not removed: ${sessionId}`);
    }
    forgetMaterializationSeed({ sessionId });
    await detachSessionMounts({ db: tauriDatabase, sessionId, detached, retained });
    if (cleanupFailures.length > 0) {
      void get().emitNotification({
        kind: 'error',
        severity: 'warning',
        title: `Couldn't remove ${cleanupFailures.length} session paths`,
        body: cleanupFailures.map((error) => formatError(error)).join('\n'),
        sessionId,
        workspaceId: session.workspaceId,
      });
    }
    if (isBranchless) {
      await purgeSessionFileVersions({ sessionId });
    }
    const sessionWorkspaceId = session.workspaceId;
    const storedAgentIds = (
      (await listAgentsForSessions(tauriDatabase, [sessionId])).get(sessionId) ?? []
    ).map((agent) => agent.id);
    const storedQuestionIds = (await listOpenQuestionsForSession(tauriDatabase, sessionId)).map(
      (question) => question.id,
    );
    await purgeSessionForDelete({ db: tauriDatabase, id: sessionId });
    const hasStoppedLateRuns = await stopStoredRuns({ sessionId }).catch(() => false);
    if (!hasStoppedLateRuns) {
      void get().emitNotification({
        kind: 'error',
        severity: 'warning',
        title: "An agent of the deleted session didn't stop",
        body: 'It started while the session was being deleted and may still be running.',
        workspaceId: session.workspaceId,
      });
    }
    storedAgentDraft.forget({ agentIds: storedAgentIds });
    storedQuestionDrafts.forget({ questionIds: storedQuestionIds });
    void get()
      .loadDormantSpend(sessionWorkspaceId)
      .catch(() => undefined);
    dropPendingTurnEvents({
      agentIds: (get().sessionPhaseRuns[sessionId] ?? []).map((agent) => agent.id),
    });
    get().evictSession({ sessionId, mode: 'delete' });
    touchArchivedCache({ workspaceId: sessionWorkspaceId });
    set((state) => {
      const cachedArchived = state.archivedSessions[sessionWorkspaceId];
      const nextArchived = cachedArchived
        ? {
            ...state.archivedSessions,
            [sessionWorkspaceId]: cachedArchived.filter((s) => s.id !== sessionId),
          }
        : state.archivedSessions;
      return {
        sessions: state.sessions.filter((s) => s.id !== sessionId),
        archivedSessions: nextArchived,
        currentSessionId: state.currentSessionId === sessionId ? null : state.currentSessionId,
        ...slotAfterSessionGone({
          drawer: state.drawer,
          back: state.drawerBack,
          grid: state.drawerGrid,
          sessionId,
        }),
      };
    });
    void get()
      .reconcileOrphanWorktrees()
      .catch(() => undefined);
  };
};

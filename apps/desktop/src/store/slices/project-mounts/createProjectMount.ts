import { loadOutsideGoal } from '../../runtime/outsideText/loadOutsideGoal';
import { prepareNewWorktree } from './prepareNewWorktree';
import { runMountSetup } from './prepareNewWorktree/runMountSetup';
import {
  insertSessionWorktree,
  updateSessionWorktreeRepoSlug,
  type SessionWorktree,
} from '@goodboy/db';
import { detectRepoSlug } from '@goodboy/core/github';
import { formatError } from '@goodboy/ui';
import type { MountId, Project, Session, SessionId, SessionProjectMount } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { tauriGhRunner } from '../../../features/integrations/github/github';
import { createWorktree, listBranchNames } from '../../../features/worktree/worktree';
import { worktreesParentOf } from '../../../features/worktree/worktreesParentOf';
import { consumeAdoptionSeed, materializationSeedFor } from '../sessions/materializationSeeds';
import { mountPlan } from '../sessions/mountPlan';
import { resolveSessionEnglishSlug } from '../sessions/englishSlug/resolveSessionEnglishSlug';
import { branchInUseError } from './mountErrors';
import { rememberWorktreeRoot } from '../storage/rememberWorktreeRoot';
import { mountBranchOrigin } from './mountBranchOrigin';
import { allocateMountDirName } from './allocateMountDirName';
import { existingWorktreeFor } from './existingWorktree/existingWorktreeFor';
import { mountViewPatch } from './mountViewPatch';
import { withRepositoryAndMountLock } from './mountLocks';
import type { GetFn, MountRestoreTarget, SetFn } from './types';

type StampRepoSlugParams = {
  readonly sessionId: SessionId;
  readonly workspaceId: string;
  readonly repoRoot: string;
  readonly worktreePath: string;
  readonly projectId: Project['id'];
};

const stampRepoSlug = async ({
  sessionId,
  workspaceId,
  repoRoot,
  worktreePath,
  projectId,
}: StampRepoSlugParams): Promise<void> => {
  try {
    const slug = await detectRepoSlug(tauriGhRunner, repoRoot, workspaceId, projectId);
    if (slug == null) {
      return;
    }
    await updateSessionWorktreeRepoSlug({
      db: tauriDatabase,
      sessionId,
      worktreePath,
      repoSlug: slug,
    });
  } catch {
    return;
  }
};

type AppendRecordParams = {
  readonly current: Readonly<Record<string, ReadonlyArray<SessionWorktree>>> | undefined;
  readonly sessionId: SessionId;
  readonly record: SessionWorktree;
};

export const withWorktreeRecord = ({
  current,
  sessionId,
  record,
}: AppendRecordParams): Readonly<Record<string, ReadonlyArray<SessionWorktree>>> => {
  const rows = current?.[sessionId] ?? [];
  if (rows.some((row) => row.id === record.id)) {
    return current ?? {};
  }
  return { ...current, [sessionId]: [...rows, record] };
};

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly session: Session;
  readonly project: Project;
  readonly mountId: MountId;
  readonly requestId: string;
  readonly reason: string;
  readonly parallelIndex: number;
  readonly taskIdentifiers?: ReadonlyArray<string>;
  readonly branch?: string;
  readonly dirName?: string;
  readonly restore?: MountRestoreTarget;
  readonly isReadyForAgent?: boolean;
};

const FOLDER_IN_PLACE_REFUSAL =
  'A plain folder works in place: no session folder is made inside it.';

export type CreatedProjectMount = Readonly<{
  mount: SessionProjectMount;
  ready: Promise<void>;
}>;

export const createProjectMount = async ({
  set,
  get,
  session,
  project,
  mountId,
  requestId,
  reason,
  parallelIndex,
  taskIdentifiers,
  branch: plannedBranch,
  dirName: plannedDirName,
  restore,
  isReadyForAgent = false,
}: Params): Promise<CreatedProjectMount> =>
  withRepositoryAndMountLock({
    repoRoot: project.rootPath,
    mountKey: `${session.id}:${requestId}`,
    run: async () => {
      const sessionId = session.id;
      const projectId = project.id;
      if (project.kind !== 'repo') {
        throw new Error(FOLDER_IN_PLACE_REFUSAL);
      }
      const repoBranches =
        plannedBranch === undefined
          ? await listBranchNames({ repoPath: project.rootPath }).catch(
              () => [] as ReadonlyArray<string>,
            )
          : [];
      if (plannedBranch === undefined) {
        await resolveSessionEnglishSlug({
          set,
          get,
          sessionId,
          ...(taskIdentifiers === undefined ? {} : { taskIdentifiers }),
        });
      }
      await loadOutsideGoal({ get, sessionId });
      const plan = mountPlan({
        state: get(),
        sessionId,
        projectId,
        mountId,
        repoBranches,
        ...(taskIdentifiers === undefined ? {} : { taskIdentifiers }),
      });
      if (plan === null) {
        throw new Error(`project not found in this workspace: ${projectId}`);
      }
      const seed = materializationSeedFor({ sessionId });
      const hasRepoMount = (get().sessionProjectMounts[sessionId] ?? []).some(
        (mount) => mount.branch !== '',
      );
      const seededBranch = hasRepoMount
        ? undefined
        : (seed?.existingBranch ?? plan.adoptedBranch ?? undefined);
      const adoptedBranch = restore?.branch ?? seededBranch;
      const adoptedFallbackRef =
        restore !== undefined || adoptedBranch === undefined ? undefined : seed?.fallbackRef;
      const seededWorktreePath =
        adoptedBranch === undefined ? undefined : seed?.existingWorktreePath;
      const existingWorktreePath =
        restore === undefined ? seededWorktreePath : (restore.worktreePath ?? undefined);
      const parentDir = worktreesParentOf({ rootPath: project.rootPath });
      let created;
      await rememberWorktreeRoot({ repoRoot: project.rootPath, addedBy: 'mount' });
      try {
        created =
          existingWorktreePath !== undefined && adoptedBranch !== undefined
            ? await existingWorktreeFor({
                repoPath: project.rootPath,
                branch: adoptedBranch,
                worktreePath: existingWorktreePath,
              })
            : await createWorktree({
                repoPath: project.rootPath,
                branchName: adoptedBranch ?? plannedBranch ?? plan.branch ?? '',
                parentDir,
                dirName:
                  plannedDirName ??
                  (await allocateMountDirName({
                    mountId,
                    repoPath: project.rootPath,
                    parentDir,
                  })),
                baseBranch: project.baseBranch ?? undefined,
                ...(adoptedBranch !== undefined ? { existingBranch: adoptedBranch } : {}),
                ...(adoptedFallbackRef !== undefined ? { fallbackRef: adoptedFallbackRef } : {}),
              });
      } catch (error) {
        await get().recordSessionEvent({
          sessionId,
          kind: 'project_materialization_refused',
          payload: { projectId, projectName: project.name, reason: formatError(error) },
        });
        const branchInUse = branchInUseError({ error });
        if (branchInUse !== null) {
          throw branchInUse;
        }
        throw error;
      }
      if (adoptedBranch !== undefined) {
        consumeAdoptionSeed({ sessionId });
      }
      const record: SessionWorktree = {
        id: mountId,
        sessionId,
        worktreePath: created.worktreePath,
        branch: created.branchName,
        parallelIndex,
        projectId,
        mountName: project.name,
        revision: 0,
        branchOrigin: mountBranchOrigin({
          isRepo: true,
          adopted: adoptedBranch !== undefined,
          reused: 'reused' in created && created.reused,
          trackedRemote: 'trackedRemote' in created && created.trackedRemote === true,
        }),
        createdAt: Date.now(),
      };
      await insertSessionWorktree(tauriDatabase, record);
      await get().recordSessionEvent({
        sessionId,
        kind: 'project_materialized',
        payload: {
          projectId,
          projectName: project.name,
          branch: created.branchName,
          reason,
        },
      });
      const mount: SessionProjectMount = {
        mountId,
        sessionId,
        projectId,
        mountName: project.name,
        worktreePath: created.worktreePath,
        lastWorktreePath: created.worktreePath,
        repoRoot: project.rootPath,
        branch: created.branchName,
        baseBranch: project.baseBranch ?? null,
        parallelIndex,
        isAttached: true,
        diskState: 'present',
        revision: 0,
      };
      set((state) => ({
        sessionProjectMounts: {
          ...state.sessionProjectMounts,
          [sessionId]: [...(state.sessionProjectMounts[sessionId] ?? []), mount],
        },
        sessionWorktrees: {
          ...state.sessionWorktrees,
          [sessionId]: [...(state.sessionWorktrees[sessionId] ?? []), created.worktreePath],
        },
        sessionWorktreeRecords: withWorktreeRecord({
          current: state.sessionWorktreeRecords,
          sessionId,
          record,
        }),
        ...mountViewPatch({ state, sessionId, mount }),
      }));
      let ready: Promise<void> = Promise.resolve();
      if (existingWorktreePath === undefined) {
        const preparing = prepareNewWorktree({
          saveSetting: get().saveSetting,
          reportError: get().reportError,
          sessionId,
          mountId,
          project,
          created,
          ...(isReadyForAgent ? { runSetup: runMountSetup({ get, sessionId, mountId }) } : {}),
        });
        if (isReadyForAgent) {
          ready = preparing.then((fact) => {
            if (fact !== null) {
              set((state) => ({
                mountSetupFacts: { ...state.mountSetupFacts, [mountId]: fact },
              }));
            }
          });
        }
      }
      void stampRepoSlug({
        sessionId,
        workspaceId: session.workspaceId,
        repoRoot: project.rootPath,
        worktreePath: created.worktreePath,
        projectId,
      });
      return { mount, ready };
    },
  });

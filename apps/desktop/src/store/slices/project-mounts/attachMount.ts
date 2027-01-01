import { updateSessionMountLifecycle } from '@goodboy/db';
import type { IsoDateTime, SessionMountView } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { tauriDatabase } from '../../../shared/lib/db';
import { worktreePlaceAwayLine } from '../../../features/worktree/worktreePlaceAwayLine';
import { worktreesParentOf } from '../../../features/worktree/worktreesParentOf';
import {
  createWorktree,
  inspectWorktree,
  listBranchNames,
  sessionDirExists,
} from '../../../features/worktree/worktree';
import { rememberWorktreeRoot } from '../storage/rememberWorktreeRoot';
import { allocateMountDirName } from './allocateMountDirName';
import { branchInUseError, mountError } from './mountErrors';
import { withRepositoryAndMountLock } from './mountLocks';
import {
  beginMountOperation,
  failMountOperation,
  markMountOperationUncertain,
  succeedMountOperation,
} from './mountOperations';
import { applyMountViews, loadMountViews, requireMountView } from './mountViews';
import { requireMountContext } from './requireMountContext';
import { retainedDirName } from './retainedDirName';
import type { AttachMountInput, GetFn, SetFn } from './types';

type ReuseParams = {
  readonly view: SessionMountView;
  readonly path: string;
  readonly isRepo: boolean;
};

const isFolderGivenUp = ({ view }: Pick<ReuseParams, 'view'>): boolean =>
  view.worktreePath === null && (view.diskState === 'removed' || view.diskState === 'missing');

const canReusePath = async ({ view, path, isRepo }: ReuseParams): Promise<boolean> => {
  if (!isRepo) {
    return sessionDirExists({ path });
  }
  const inspection = await inspectWorktree({ repoPath: view.repoRoot, worktreePath: path });
  if (inspection.kind === 'repository-unavailable') {
    throw mountError({
      code: 'repository-unavailable',
      message: `repository unavailable: ${view.repoRoot}`,
      mountId: view.id,
    });
  }
  if (inspection.kind === 'place-away') {
    if (isFolderGivenUp({ view })) {
      return false;
    }
    throw mountError({
      code: 'place-away',
      message: worktreePlaceAwayLine({ path }),
      mountId: view.id,
    });
  }
  if (inspection.kind === 'foreign-directory') {
    throw mountError({
      code: 'directory-occupied',
      message: `directory is not a worktree of this repository: ${path}`,
      mountId: view.id,
    });
  }
  return inspection.kind === 'registered';
};

export const attachMount = (set: SetFn, get: GetFn) => {
  return async ({
    sessionId,
    mountId,
    requestId,
    expectedRevision,
    canFetchRemote = false,
    fallbackRef,
  }: AttachMountInput): Promise<SessionMountView> => {
    const views = await loadMountViews({ get, sessionId });
    const view = requireMountView({ views, mountId });
    if (expectedRevision !== undefined && expectedRevision !== view.revision) {
      throw mountError({
        code: 'revision-conflict',
        message: 'the mount changed before it could be attached',
        mountId,
      });
    }
    const { session, project } = requireMountContext({
      get,
      sessionId,
      projectId: view.projectId,
    });
    const isRepo = project.kind === 'repo';
    return withRepositoryAndMountLock({
      repoRoot: view.repoRoot,
      mountKey: `${sessionId}:${mountId}`,
      run: async () => {
        const operation = await beginMountOperation({
          sessionId,
          requestId: requestId ?? crypto.randomUUID(),
          kind: 'attach',
          mountId,
          expectedRevision: view.revision,
          input: { repoRoot: view.repoRoot, branch: view.branch },
        });
        const retained = view.worktreePath ?? view.lastWorktreePath;
        const reusable =
          retained !== null && (await canReusePath({ view, path: retained, isRepo }));
        const attachedPath = await (async (): Promise<string> => {
          if (reusable && retained !== null) {
            return retained;
          }
          if (!isRepo) {
            await failMountOperation({ operation, errorCode: 'unknown-state' });
            throw mountError({
              code: 'unknown-state',
              message: 'folder mounts cannot be recreated once their directory is gone',
              mountId,
            });
          }
          const branches = await listBranchNames({ repoPath: view.repoRoot }).catch(
            () => [] as ReadonlyArray<string>,
          );
          const isBranchLocal = branches.includes(view.branch);
          if (!canFetchRemote && !isBranchLocal) {
            await failMountOperation({ operation, errorCode: 'branch-missing' });
            throw mountError({
              code: 'branch-missing',
              message: `branch no longer exists: ${view.branch}`,
              mountId,
            });
          }
          const parentDir = worktreesParentOf({ rootPath: view.repoRoot });
          await rememberWorktreeRoot({ repoRoot: view.repoRoot, addedBy: 'mount' });
          try {
            const created = await createWorktree({
              repoPath: view.repoRoot,
              branchName: view.branch,
              parentDir,
              dirName:
                retainedDirName({ path: retained }) ??
                (await allocateMountDirName({ mountId, repoPath: view.repoRoot, parentDir })),
              existingBranch: view.branch,
              ...(fallbackRef === undefined || isBranchLocal ? {} : { fallbackRef }),
            });
            return created.worktreePath;
          } catch (error) {
            const branchInUse = branchInUseError({ error, mountId });
            await failMountOperation({
              operation,
              errorCode: branchInUse === null ? 'unknown-state' : 'branch-taken',
            });
            if (branchInUse !== null) {
              throw branchInUse;
            }
            throw mountError({
              code: 'unknown-state',
              message: `could not recreate the worktree: ${formatError(error)}`,
              mountId,
            });
          }
        })();
        const written = await updateSessionMountLifecycle({
          db: tauriDatabase,
          sessionId,
          mountId,
          worktreePath: attachedPath,
          isAttached: true,
          diskState: 'present',
          expectedRevision: view.revision,
          updatedAt: new Date().toISOString() as IsoDateTime,
        }).catch(async (error: unknown) => {
          await markMountOperationUncertain({ operation, errorCode: 'directory-occupied' });
          throw mountError({
            code: 'directory-occupied',
            message: `directory already belongs to another mount: ${formatError(error)}`,
            mountId,
          });
        });
        if (!written) {
          await markMountOperationUncertain({ operation, errorCode: 'revision-conflict' });
          throw mountError({
            code: 'revision-conflict',
            message: 'the mount changed while attaching it',
            mountId,
          });
        }
        await succeedMountOperation({
          operation,
          result: {
            mountId,
            worktreePath: attachedPath,
            branch: view.branch,
            repoRoot: view.repoRoot,
          },
        });
        const nextViews = await loadMountViews({ get, sessionId });
        applyMountViews({ set, sessionId, views: nextViews });
        return requireMountView({ views: nextViews, mountId });
      },
    });
  };
};

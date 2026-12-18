import { updateSessionMountBranch } from '@goodboy/db';
import type { SessionMountView } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { renameBranchChecked } from '../../../../features/worktree/branchCleanup';
import { invalidateLocalBranchesCache } from '../../../../features/worktree/worktree';
import { tauriDatabase } from '../../../../shared/lib/db';
import { mountError } from '../mountErrors';
import { nowIso } from '../nowIso';
import { withRepositoryAndMountLock } from '../mountLocks';
import { clearMountBranchObservation } from '../mountBranchObservations';
import { applyMountViews, loadMountViews, requireMountView } from '../mountViews';
import type { SliceDeps } from '../../../slice-types';
import type { RenameMountBranchInput } from '../types';

export const renameMountBranch = ({ set, get }: SliceDeps) => {
  return async ({
    sessionId,
    mountId,
    from,
    to,
  }: RenameMountBranchInput): Promise<SessionMountView> => {
    const views = await loadMountViews({ get, sessionId });
    const view = requireMountView({ views, mountId });
    return withRepositoryAndMountLock({
      repoRoot: view.repoRoot,
      mountKey: `${sessionId}:${mountId}`,
      run: async () => {
        await renameBranchChecked({ repoRoot: view.repoRoot, from, to });
        invalidateLocalBranchesCache(view.repoRoot);
        const isWritten = await updateSessionMountBranch({
          db: tauriDatabase,
          sessionId,
          mountId,
          branch: to,
          expectedRevision: view.revision,
          updatedAt: nowIso({}),
        });
        if (!isWritten) {
          const rollback = await renameBranchChecked({
            repoRoot: view.repoRoot,
            from: to,
            to: from,
          }).then(
            () => '',
            (error: unknown) => `, and ${to} could not be renamed back: ${formatError(error)}`,
          );
          throw mountError({
            code: 'revision-conflict',
            message: `the mount changed while renaming its branch${rollback}`,
            mountId,
          });
        }
        clearMountBranchObservation({ set, sessionId, mountId });
        const nextViews = await loadMountViews({ get, sessionId });
        applyMountViews({ set, sessionId, views: nextViews });
        const isPrimary = nextViews[0]?.id === mountId;
        if (isPrimary) {
          set((state) => ({ sessionBranches: { ...state.sessionBranches, [sessionId]: to } }));
        }
        await get().recordSessionEvent({
          sessionId,
          kind: 'branch_switched',
          payload: { mountId, from, to },
        });
        return requireMountView({ views: nextViews, mountId });
      },
    });
  };
};

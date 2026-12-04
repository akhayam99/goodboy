import type { SessionId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import type {
  LeadEditApplied,
  LeadEditApplyParams,
} from '../../../../features/worktree/worktreeLeadEditApply';
import type {
  WorktreeWriterLease,
  WorktreeWriterParams,
} from '../../../../features/worktree/worktree';
import { CommandError } from '../../../../shared/lib/invokeCommand';
import type { ApplyLeadEditOutcome, ApplyLeadEditParams } from '../ports';

export type LeadEditMountFacts = Readonly<{
  revision: number;
  worktreePath: string | null;
  branch: string;
  repoRoot: string;
  baseBranch: string | null;
}>;

export type ReadLeadEditMountParams = Readonly<{
  sessionId: SessionId;
  mountId: string;
}>;

export type LeadEditPortDeps = Readonly<{
  readMount: (params: ReadLeadEditMountParams) => Promise<LeadEditMountFacts | null>;
  acquireWriter: (params: WorktreeWriterParams) => Promise<WorktreeWriterLease>;
  cancelWriter: (params: WorktreeWriterParams) => Promise<WorktreeWriterLease>;
  releaseWriter: (params: WorktreeWriterParams) => Promise<WorktreeWriterLease>;
  apply: (params: LeadEditApplyParams) => Promise<LeadEditApplied>;
}>;

type PathParams = {
  readonly path: string;
};

const trimmedPathOf = ({ path }: PathParams): string => path.replace(/\/+$/, '');

const MOUNT_MOVED = 'the folder changed while the edit waited';

export const applyLeadEditPortOf =
  ({ readMount, acquireWriter, cancelWriter, releaseWriter, apply }: LeadEditPortDeps) =>
  async ({
    sessionId,
    mountId,
    mountRevision,
    worktreePath,
    branch,
    message,
    edits,
    holder,
  }: ApplyLeadEditParams): Promise<ApplyLeadEditOutcome> => {
    const mount = await readMount({ sessionId, mountId });
    if (
      mount === null ||
      mount.worktreePath !== worktreePath ||
      mount.revision !== mountRevision ||
      mount.branch !== branch
    ) {
      return { kind: 'refused', message: MOUNT_MOVED };
    }
    const lease = await acquireWriter({ path: worktreePath, holder });
    if (!lease.isGranted) {
      await cancelWriter({ path: worktreePath, holder });
      return { kind: 'locked' };
    }
    try {
      const applied = await apply({
        worktreePath,
        expectedBranch: branch,
        baseBranch: mount.baseBranch,
        isOwnCheckout:
          trimmedPathOf({ path: worktreePath }) === trimmedPathOf({ path: mount.repoRoot }),
        message,
        edits,
      });
      return { kind: 'applied', ...applied };
    } catch (error) {
      if (error instanceof CommandError && error.kind !== 'git' && error.kind !== 'io') {
        return { kind: 'refused', message: error.message };
      }
      return { kind: 'failed', message: formatError(error) };
    } finally {
      await releaseWriter({ path: worktreePath, holder });
    }
  };

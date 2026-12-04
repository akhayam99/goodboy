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

const MOUNT_MOVED = 'the folder changed while the edit waited';

type MovedParams = Readonly<{
  mount: LeadEditMountFacts;
  params: ApplyLeadEditParams;
}>;

const hasMountMoved = ({ mount, params }: MovedParams): boolean =>
  mount.worktreePath !== params.worktreePath ||
  mount.revision !== params.mountRevision ||
  mount.branch !== params.branch;

export const applyLeadEditPortOf =
  ({ readMount, acquireWriter, cancelWriter, releaseWriter, apply }: LeadEditPortDeps) =>
  async (params: ApplyLeadEditParams): Promise<ApplyLeadEditOutcome> => {
    const { sessionId, mountId, worktreePath, branch, message, edits, holder } = params;
    const before = await readMount({ sessionId, mountId });
    if (before === null || hasMountMoved({ mount: before, params })) {
      return { kind: 'refused', message: MOUNT_MOVED };
    }
    const lease = await acquireWriter({ path: worktreePath, holder });
    if (!lease.isGranted) {
      await cancelWriter({ path: worktreePath, holder });
      return { kind: 'locked' };
    }
    try {
      const mount = await readMount({ sessionId, mountId });
      if (mount === null || hasMountMoved({ mount, params })) {
        return { kind: 'refused', message: MOUNT_MOVED };
      }
      const applied = await apply({
        worktreePath,
        expectedBranch: branch,
        baseBranch: mount.baseBranch,
        editKey: holder,
        message,
        edits,
      });
      return { kind: 'applied', ...applied };
    } catch (error) {
      if (
        error instanceof CommandError &&
        error.kind !== 'git' &&
        error.kind !== 'io' &&
        error.kind !== 'restore_failed'
      ) {
        return { kind: 'refused', message: error.message };
      }
      return { kind: 'failed', message: formatError(error) };
    } finally {
      await releaseWriter({ path: worktreePath, holder });
    }
  };

import type { SessionId } from '@goodboy/types';
import type { BranchPushResult } from '../../store/slices/github/branchPushResult';
import { createPort } from './createPort';

type GuardParams = {
  readonly sessionId: SessionId;
  readonly mountId: string;
  readonly worktreePath: string;
  readonly branch: string;
  readonly projectId: string | null;
  readonly sha: string | null;
  readonly push: () => Promise<BranchPushResult>;
};

type MergeGuardPort = (params: GuardParams) => Promise<BranchPushResult>;

const slot = createPort<MergeGuardPort>();

export const registerMergeGuardPort = slot.register;

export const currentMergeGuardPort = slot.current;

import type { ResolveCandidate, SessionId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import type { IntegratedWorktreeCandidate } from '../../../../features/worktree/integrateTypes';
import { integrateWorktreeCandidate } from '../../../../features/worktree/worktree';
import { CommandError } from '../../../../shared/lib/invokeCommand';
import type { GetFn } from '../../../slice-types';
import { ensureFolderFree } from '../../folder-writes/ensureFolderFree';
import { FolderBusyError } from '../../folder-writes/folderBusyError';
import { writerOfHolder } from '../../folder-writes/writerOfHolder';
import { withCandidateLock } from '../candidateLock';

const NO_LONGER_APPLIES = 'the fix no longer applies on the branch';
const BRANCH_MOVED = 'the branch moved';

export type IntegrationAttempt =
  | { readonly kind: 'landed'; readonly value: IntegratedWorktreeCandidate }
  | { readonly kind: 'conflict'; readonly isMoved: boolean };

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
  readonly candidate: ResolveCandidate;
  readonly expectedHead: string;
  readonly shouldRebase?: boolean;
};

const integrateOnce = async ({
  get,
  sessionId,
  candidate,
  expectedHead,
  shouldRebase = false,
}: Params): Promise<IntegrationAttempt> => {
  const { worktreePath } = candidate;
  ensureFolderFree({ get, sessionId, mountId: null, worktreePath });
  try {
    const value = await withCandidateLock({
      worktreePath: candidate.worktreePath,
      holder: `accept:${candidate.id}`,
      run: () =>
        integrateWorktreeCandidate({
          worktreePath: candidate.worktreePath,
          candidateId: candidate.id,
          candidateSha: candidate.candidateSha,
          expectedHead,
          shouldRebase,
        }),
    });
    return { kind: 'landed', value };
  } catch (error) {
    if (error instanceof CommandError && error.kind === 'folder_busy') {
      throw new FolderBusyError({
        writer: writerOfHolder({ state: get(), holder: error.message }),
      });
    }
    const text = formatError(error);
    const isMoved = text.includes(BRANCH_MOVED);
    if (!isMoved && !text.includes(NO_LONGER_APPLIES)) {
      throw error;
    }
    return { kind: 'conflict', isMoved };
  }
};

export const integrateFollowingTheBranch = async ({
  ...params
}: Params): Promise<IntegrationAttempt> => {
  const first = await integrateOnce(params);
  if (first.kind === 'conflict' && first.isMoved) {
    const second = await integrateOnce({ ...params, shouldRebase: true });
    return second.kind === 'conflict' ? { kind: 'conflict', isMoved: true } : second;
  }
  return first;
};

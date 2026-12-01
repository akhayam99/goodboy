import type { ResolveCandidate } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import type { IntegratedWorktreeCandidate } from '../../../../features/worktree/integrateTypes';
import { integrateWorktreeCandidate } from '../../../../features/worktree/worktree';
import { withCandidateLock } from '../candidateLock';

const NO_LONGER_APPLIES = 'the fix no longer applies on the branch';
const BRANCH_MOVED = 'the branch moved';

export type IntegrationAttempt =
  | { readonly kind: 'landed'; readonly value: IntegratedWorktreeCandidate }
  | { readonly kind: 'conflict'; readonly isMoved: boolean };

type Params = {
  readonly candidate: ResolveCandidate;
  readonly expectedHead: string;
  readonly shouldRebase?: boolean;
};

const integrateOnce = async ({
  candidate,
  expectedHead,
  shouldRebase = false,
}: Params): Promise<IntegrationAttempt> => {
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
    const text = formatError(error);
    const isMoved = text.includes(BRANCH_MOVED);
    if (!isMoved && !text.includes(NO_LONGER_APPLIES)) {
      throw error;
    }
    return { kind: 'conflict', isMoved };
  }
};

export const integrateFollowingTheBranch = async ({
  candidate,
  expectedHead,
}: Params): Promise<IntegrationAttempt> => {
  const first = await integrateOnce({ candidate, expectedHead });
  if (first.kind === 'conflict' && first.isMoved) {
    const second = await integrateOnce({ candidate, expectedHead, shouldRebase: true });
    return second.kind === 'conflict' ? { kind: 'conflict', isMoved: true } : second;
  }
  return first;
};

import type { ResolveAttempt } from '@goodboy/types';
import { readyFixBlocking } from '../../store/slices/resolve/resolveLane';
import type { ResolveCandidateWithItems } from '../../store/slices/resolve/state';

type Params = {
  readonly attempt: ResolveAttempt | null;
  readonly itemId: string;
  readonly candidates: ReadonlyArray<ResolveCandidateWithItems>;
  readonly attempts: ReadonlyArray<ResolveAttempt>;
};

export const replyBlockerOf = ({
  attempt,
  itemId,
  candidates,
  attempts,
}: Params): string | null => {
  const worktreePath = attempt?.mountTarget?.worktreePath ?? null;
  if (attempt === null || worktreePath === null) {
    return null;
  }
  const others = candidates.filter(
    ({ candidate, items }) =>
      candidate.state !== 'ready' || !items.some((member) => member.queueItemId === itemId),
  );
  const blocker = readyFixBlocking({
    candidates: others,
    attempts,
    worktreePath,
    threadIds: attempt.threadIds,
  });
  if (blocker === null) {
    return null;
  }
  return others.find((entry) => entry.candidate.id === blocker.id)?.items[0]?.queueItemId ?? null;
};

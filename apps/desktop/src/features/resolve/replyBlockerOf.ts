import type { ResolveAttempt } from '@goodboy/types';
import { readyFixBlocking } from '../../store/slices/resolve/resolveLane';
import { carriesWorkingTree } from './notes/carriesWorkingTree';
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
  if (attempt === null) {
    return null;
  }
  const isOwnReady = candidates.some(
    ({ candidate, items }) =>
      candidate.state === 'ready' && items.some((member) => member.queueItemId === itemId),
  );
  if (isOwnReady && carriesWorkingTree({ threadIds: attempt.threadIds })) {
    return itemId;
  }
  const worktreePath = attempt.mountTarget?.worktreePath ?? null;
  if (worktreePath === null) {
    return null;
  }
  const blocker = readyFixBlocking({
    candidates,
    attempts,
    worktreePath,
    threadIds: attempt.threadIds,
  });
  if (blocker === null) {
    return null;
  }
  return (
    candidates.find((entry) => entry.candidate.id === blocker.id)?.items[0]?.queueItemId ?? null
  );
};

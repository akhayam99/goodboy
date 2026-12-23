import type { ResolveAttempt } from '@goodboy/types';
import type { ResolveCandidateWithItems } from '../../store/slices/resolve/state';
import { carriesWorkingTree } from './notes/carriesWorkingTree';

type Params = {
  readonly attempt: ResolveAttempt | null;
  readonly itemId: string;
  readonly candidates: ReadonlyArray<ResolveCandidateWithItems>;
};

export const holdsReadyNoteFix = ({ attempt, itemId, candidates }: Params): boolean =>
  attempt !== null &&
  carriesWorkingTree({ threadIds: attempt.threadIds }) &&
  candidates.some(
    ({ candidate, items }) =>
      candidate.state === 'ready' && items.some((member) => member.queueItemId === itemId),
  );

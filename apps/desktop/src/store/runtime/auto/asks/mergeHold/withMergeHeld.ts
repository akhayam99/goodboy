import type { SessionId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import type { AgentVerbContext } from '../../verbContext';
import { askMergeAt } from './askMergeAt';
import { mergeHoldsOf, type MergeHold } from './mergeHoldsOf';
import { takeMergeBack } from './takeMergeBack';
import { treesWithMergeOf } from './treesWithMergeOf';

export type PushPlace = Readonly<{
  sessionId: SessionId;
  mountId: string;
  worktreePath: string | null;
  branch: string | null;
  projectId?: string | null;
}>;

type PlaceParams = {
  readonly ctx: AgentVerbContext;
  readonly place: PushPlace;
};

const holdsAt = async ({ ctx, place }: PlaceParams): Promise<ReadonlyArray<MergeHold>> => {
  const trees = await treesWithMergeOf({ db: ctx.db });
  const holds = await mergeHoldsOf({ db: ctx.db, trees });
  return holds.filter(({ delegation, mountId }) => {
    const { target } = delegation;
    const isSameBranch = place.branch === null || target['branch'] === place.branch;
    const isSameRepository =
      mountId === place.mountId ||
      (place.worktreePath !== null && target['worktreePath'] === place.worktreePath) ||
      (place.projectId != null && target['projectId'] === place.projectId);
    return isSameBranch && isSameRepository;
  });
};

type OutcomeParams<T> = {
  readonly outcome: T;
};

type RefusedParams = {
  readonly reason: string;
};

type Params<T> = PlaceParams & {
  readonly sha: string;
  readonly push: () => Promise<T>;
  readonly isOnline: (params: OutcomeParams<T>) => boolean;
  readonly refused: (params: RefusedParams) => T | Promise<T>;
};

export const withMergeHeld = async <T>({
  ctx,
  place,
  sha,
  push,
  isOnline,
  refused,
}: Params<T>): Promise<T> => {
  try {
    for (const hold of await holdsAt({ ctx, place })) {
      const { state } = hold.merge;
      const isOlderYes = (state === 'on' || state === 'turning_on') && hold.merge.sha !== sha;
      if (isOlderYes || state === 'turning_off') {
        await takeMergeBack({ ctx, hold, via: place });
      }
    }
  } catch (error) {
    return refused({
      reason: `You said yes to merge an older commit, and Goodboy could not turn that auto-merge off. ${formatError(error)}`,
    });
  }
  const outcome = await push();
  if (!isOnline({ outcome })) {
    return outcome;
  }
  for (const hold of await holdsAt({ ctx, place }).catch((): ReadonlyArray<MergeHold> => [])) {
    if (hold.isLive && hold.merge.state === 'asked' && hold.merge.sha !== sha) {
      const isAsked = await askMergeAt({ ctx, hold, sha, via: place })
        .then(() => true)
        .catch((): boolean => false);
      if (!isAsked) {
        break;
      }
    }
  }
  return outcome;
};

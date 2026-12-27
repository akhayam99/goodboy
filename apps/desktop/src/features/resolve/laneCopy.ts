import type { ResolveAttempt } from '@goodboy/types';
import { RESOLVE_VOCAB, applyFixesLabel } from './commentProjection';

export const LANE_REBUILD_HINT =
  'An earlier fix on this branch was dropped or changed, so this fix is rebuilt on top of the branch as it is now. Start from the earlier attempt and adapt it to the current code.';

export const LANE_REBUILD_FAILED_LABEL = "A fix couldn't be rebuilt on top of the branch";

export const LANE_QUEUED_SENTENCE = 'Goes next, after the fix that runs now';

export const LANE_READY_FIX_FIRST = 'Apply or skip the ready fix first';

export const WAITS_FOR_DECISION = 'Goes next, after you decide on the fix before it';

export const TAKE_BACK = 'Take back';

export const FIX_STARTS = 'Starts the fix';

export const isLaneRebuildAttempt = ({ attempt }: { readonly attempt: ResolveAttempt }): boolean =>
  attempt.launchChoice?.hint?.includes(LANE_REBUILD_HINT) === true;

export const laneRebuildLine = ({ count }: { readonly count: number }): string =>
  count === 1
    ? '1 fix was built beside another. It is being rebuilt on top of the lane'
    : `${count} fixes were built beside others. They are being rebuilt on top of the lane`;

export const laneProgressLine = ({
  position,
  total,
  nextTitle,
}: {
  readonly position: number;
  readonly total: number;
  readonly nextTitle: string | null;
}): string => {
  const head = `Fixing ${position} of ${total}`;
  return nextTitle === null ? head : `${head} · next: ${nextTitle}`;
};

export const laneWaitingLine = ({
  total,
  queued,
}: {
  readonly total: number;
  readonly queued: number;
}): string =>
  queued === 0
    ? `Waiting for your answer · ${total === 1 ? '1 fix' : `${total} fixes`} in the lane`
    : `Waiting for your answer · ${queued} queued after it`;

export const acceptUpToLabel = ({
  count,
  notes = 0,
}: {
  readonly count: number;
  readonly notes?: number;
}): string => {
  if (count === 1) {
    return RESOLVE_VOCAB.applyFix;
  }
  const head = applyFixesLabel({ count });
  if (notes === 0) {
    return head;
  }
  return notes === 1 ? `${head} · 1 is a note` : `${head} · ${notes} are notes`;
};

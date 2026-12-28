import type { AgentId } from '@goodboy/types';
import type { PushFixState } from './pushFixStateOf';

export type PushFixPlace = 'none' | 'rebase' | 'header' | 'review' | 'line';

type Params = {
  readonly fix: PushFixState;
  readonly rebaseFixerId: AgentId | null;
  readonly hasHeaderFailure: boolean;
  readonly hasReviewFailure: boolean;
};

export const pushFixPlaceOf = ({
  fix,
  rebaseFixerId,
  hasHeaderFailure,
  hasReviewFailure,
}: Params): PushFixPlace => {
  if (fix.kind === 'none') {
    return 'none';
  }
  if (fix.kind === 'working' && fix.agentId === rebaseFixerId) {
    return 'rebase';
  }
  if (fix.kind === 'pushed') {
    return 'line';
  }
  if (hasHeaderFailure) {
    return 'header';
  }
  return hasReviewFailure ? 'review' : 'line';
};

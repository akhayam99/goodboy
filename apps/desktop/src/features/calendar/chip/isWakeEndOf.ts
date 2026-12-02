import type { MeetingPauseCause, MeetingRecorderState } from '@goodboy/types';
import { CALL_END_LIMITS } from './callEndLimits';
import type { TrackedFamily } from './leaveOf';

type Params = {
  readonly isFirstGone: boolean;
  readonly isSecondGone: boolean;
  readonly gapMs: number;
  readonly state: MeetingRecorderState;
  readonly pauseCause: MeetingPauseCause | null;
  readonly tracked: TrackedFamily;
};

export const isWakeEndOf = ({
  isFirstGone,
  isSecondGone,
  gapMs,
  state,
  pauseCause,
  tracked,
}: Params): boolean =>
  isFirstGone &&
  isSecondGone &&
  gapMs > CALL_END_LIMITS.graceMs &&
  state === 'paused' &&
  pauseCause === 'left' &&
  tracked.canEnd;

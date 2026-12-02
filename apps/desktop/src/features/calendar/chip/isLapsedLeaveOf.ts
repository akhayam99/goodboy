import type { MeetingRecorderSnapshot } from '@goodboy/types';

type Params = {
  readonly snapshot: MeetingRecorderSnapshot;
  readonly now: number;
};

export const isLapsedLeaveOf = ({ snapshot, now }: Params): boolean =>
  snapshot.state === 'paused' &&
  snapshot.pauseCause === 'left' &&
  snapshot.rejoinUntil !== null &&
  now > snapshot.rejoinUntil;

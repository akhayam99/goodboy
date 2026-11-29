import type { MeetingRecorderSnapshot } from '@goodboy/types';

type Params = {
  readonly snapshot: MeetingRecorderSnapshot;
};

export const isRecorderActive = ({ snapshot }: Params): boolean =>
  snapshot.meetingKey !== null &&
  (snapshot.state === 'recording' || snapshot.state === 'paused' || snapshot.state === 'stopping');

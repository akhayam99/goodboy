import type { MeetingRecorderSnapshot } from '@goodboy/types';

type Params = {
  readonly current: MeetingRecorderSnapshot | null;
  readonly incoming: MeetingRecorderSnapshot;
};

export const newerSnapshotOf = ({ current, incoming }: Params): MeetingRecorderSnapshot => {
  if (current !== null && incoming.revision <= current.revision) {
    return current;
  }
  return incoming;
};

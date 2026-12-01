import type { MeetingId } from '@goodboy/types';
import { createLatestOnly } from '../../runtime/state-writes/latestOnly';

type MeetingKeyParams = {
  readonly meetingId: MeetingId;
};

export const meetingsWrites = {
  loads: createLatestOnly(),
  undoMs: 30_000,
  undoTimers: new Map<MeetingId, ReturnType<typeof setTimeout>>(),
  restoring: new Set<MeetingId>(),
  listKey: 'meetings-list',
  pageKey: ({ meetingId }: MeetingKeyParams) => `meetings-page:${meetingId}`,
};

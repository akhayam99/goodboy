import type { MeetingId } from '@goodboy/types';
import { createLatestOnly } from '../../runtime/state-writes/latestOnly';

type MeetingKeyParams = {
  readonly meetingId: MeetingId;
};

export const meetingsWrites = {
  loads: createLatestOnly(),
  listKey: 'meetings-list',
  pageKey: ({ meetingId }: MeetingKeyParams) => `meetings-page:${meetingId}`,
};

import type { GetFn } from '../../slice-types';
import { isMeetingOpen } from './isMeetingOpen';

type Params = {
  readonly get: GetFn;
};

export const refreshMeetings = async ({ get }: Params): Promise<void> => {
  await get().loadMeetings();
  const meetingId = get().meetingPage?.meetingId;
  if (meetingId !== undefined && isMeetingOpen({ state: get(), meetingId })) {
    await get().loadMeetingPage({ meetingId });
  }
};

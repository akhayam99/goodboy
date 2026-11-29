import type { GetFn } from '../../slice-types';

type Params = {
  readonly get: GetFn;
  readonly now: number;
};

export const refreshMeetings = async ({ get, now }: Params): Promise<void> => {
  await get().loadMeetings({ now });
  const view = get().meetingsView;
  if (view.kind === 'meeting') {
    await get().loadMeetingPage({ meetingId: view.meetingId, now });
  }
};

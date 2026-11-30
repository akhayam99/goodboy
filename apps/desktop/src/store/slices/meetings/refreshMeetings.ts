import type { GetFn } from '../../slice-types';

type Params = {
  readonly get: GetFn;
};

export const refreshMeetings = async ({ get }: Params): Promise<void> => {
  await get().loadMeetings();
  const view = get().meetingsView;
  if (view.kind === 'meeting') {
    await get().loadMeetingPage({ meetingId: view.meetingId });
  }
};

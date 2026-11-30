import type { MeetingId } from '@goodboy/types';

type RemoveParams = {
  readonly meetingId: MeetingId;
};

type Params = {
  readonly meetingIds: ReadonlyArray<MeetingId>;
  readonly remove: (params: RemoveParams) => Promise<boolean>;
};

export const removeMeetings = async ({ meetingIds, remove }: Params): Promise<number> => {
  let removed = 0;
  for (const meetingId of meetingIds) {
    if (await remove({ meetingId })) {
      removed += 1;
    }
  }
  return removed;
};

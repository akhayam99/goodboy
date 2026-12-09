import { closeMeetingEnd } from '@goodboy/db/meetings';
import { brandId, type MeetingId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { useCallChipTranscribeStore } from './callChipTranscribeStore';

type Params = {
  readonly meetingKey: string;
  readonly now: number;
};

export const closeAdHocMeetingEnd = async ({ meetingKey, now }: Params): Promise<void> => {
  const { adhocMeetingKeys } = useCallChipTranscribeStore.getState();
  if (!adhocMeetingKeys.includes(meetingKey)) {
    return;
  }
  await closeMeetingEnd({
    db: tauriDatabase,
    meetingId: brandId<MeetingId>({ value: meetingKey }),
    endAt: now,
    now,
  });
};

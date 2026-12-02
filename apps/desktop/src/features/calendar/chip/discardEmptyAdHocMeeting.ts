import { deleteMeetingIfNoCapture } from '@goodboy/db/meetings';
import { brandId, type MeetingId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { useCallChipTranscribeStore } from './callChipTranscribeStore';

type Params = {
  readonly meetingKey: string;
};

export const discardEmptyAdHocMeeting = async ({ meetingKey }: Params): Promise<void> => {
  const { adhocMeetingKeys } = useCallChipTranscribeStore.getState();
  if (!adhocMeetingKeys.includes(meetingKey)) {
    return;
  }
  await deleteMeetingIfNoCapture({
    db: tauriDatabase,
    meetingId: brandId<MeetingId>({ value: meetingKey }),
  });
  useCallChipTranscribeStore.setState((current) => ({
    adhocMeetingKeys: current.adhocMeetingKeys.filter((key) => key !== meetingKey),
  }));
};

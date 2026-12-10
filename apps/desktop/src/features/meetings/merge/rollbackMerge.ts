import { clearMeetingSpeaker, restoreMeetingReminders } from '@goodboy/db/meetings';
import { brandId, type MeetingCaptureMove, type MeetingId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { meetingRecorderCommands } from '../../meeting-recorder/meetingRecorderCommands';

type Params = {
  readonly receipt: MeetingCaptureMove;
  readonly addedSpeakerKeys: ReadonlyArray<string>;
  readonly movedReminderIds: ReadonlyArray<string>;
};

export const rollbackMerge = async ({
  receipt,
  addedSpeakerKeys,
  movedReminderIds,
}: Params): Promise<void> => {
  const sourceId = brandId<MeetingId>({ value: receipt.fromMeetingId });
  const targetId = brandId<MeetingId>({ value: receipt.toMeetingId });
  try {
    await meetingRecorderCommands.undoMove({ receipt });
  } finally {
    await restoreMeetingReminders({
      db: tauriDatabase,
      fromMeetingId: targetId,
      toMeetingId: sourceId,
      reminderIds: movedReminderIds,
    });
    for (const speakerKey of addedSpeakerKeys) {
      await clearMeetingSpeaker({ db: tauriDatabase, meetingId: targetId, speakerKey });
    }
  }
};

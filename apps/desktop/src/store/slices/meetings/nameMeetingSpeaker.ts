import {
  clearMeetingSpeaker,
  nameMeetingSpeaker as writeSpeaker,
  readMeeting,
} from '@goodboy/db/meetings';
import { brandId, type MeetingId, type MeetingSpeakerId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { MEETING_DELETED_LINE } from './meetingsErrors';

type Params = {
  readonly meetingId: MeetingId;
  readonly speakerKey: string;
  readonly name: string | null;
  readonly now: number;
};

export const nameMeetingSpeaker = ({ get }: SliceDeps) => {
  return async ({ meetingId, speakerKey, name, now }: Params): Promise<CommitResult<null>> => {
    const trimmed = name === null ? '' : name.trim();
    const result = await commitAfterConfirm({
      get,
      failureTitle: "Couldn't save the speaker's name",
      target: {},
      step: async () => {
        if ((await readMeeting({ db: tauriDatabase, meetingId })) === null) {
          throw new Error(MEETING_DELETED_LINE);
        }
        if (trimmed === '') {
          await clearMeetingSpeaker({ db: tauriDatabase, meetingId, speakerKey });
          return null;
        }
        await writeSpeaker({
          db: tauriDatabase,
          speaker: {
            id: brandId<MeetingSpeakerId>({ value: crypto.randomUUID() }),
            meetingId,
            speakerKey,
            name: trimmed,
            createdAt: now,
            updatedAt: now,
          },
        });
        return null;
      },
      commit: () => undefined,
    });
    await get().loadMeetingPage({ meetingId, now });
    return result;
  };
};

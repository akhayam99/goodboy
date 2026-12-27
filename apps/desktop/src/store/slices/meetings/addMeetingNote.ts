import { insertReminderEntry } from '@goodboy/db';
import { readMeeting } from '@goodboy/db/meetings';
import {
  brandId,
  type MeetingId,
  type ReminderEntry,
  type ReminderId,
  type WorkspaceId,
} from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { putCaptureEntry } from '../capture/replaceCaptureEntry';
import { EMPTY_NOTE_LINE, MEETING_DELETED_LINE } from './meetingsErrors';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly meetingId: MeetingId;
  readonly text: string;
  readonly now: number;
};

export const addMeetingNote = ({ set, get }: SliceDeps) => {
  return async ({
    workspaceId,
    meetingId,
    text,
    now,
  }: Params): Promise<CommitResult<ReminderEntry>> => {
    const trimmed = text.trim();
    if (trimmed === '') {
      return { isOk: false, error: new Error(EMPTY_NOTE_LINE) };
    }
    const entry: ReminderEntry = {
      id: brandId<ReminderId>({ value: crypto.randomUUID() }),
      workspaceId,
      kind: 'note',
      text: trimmed,
      body: '',
      trigger: 'none',
      dueAt: null,
      offsetMs: null,
      target: null,
      meetingId,
      repoPath: null,
      snoozedUntil: null,
      doneAt: null,
      repeatRule: null,
      createdAt: now,
    };
    const result = await commitAfterConfirm({
      get,
      failureTitle: "Couldn't save the note",
      target: { workspaceId },
      step: async () => {
        if ((await readMeeting({ db: tauriDatabase, meetingId })) === null) {
          throw new Error(MEETING_DELETED_LINE);
        }
        await insertReminderEntry({ db: tauriDatabase, entry });
        return entry;
      },
      commit: () => putCaptureEntry({ set, entry }),
    });
    await get().loadMeetingPage({ meetingId });
    return result;
  };
};

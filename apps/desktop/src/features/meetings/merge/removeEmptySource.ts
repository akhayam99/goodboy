import {
  deleteMeetingIfNoCapture,
  listMeetingIdsWithReport,
  listMeetingNoteCounts,
} from '@goodboy/db/meetings';
import type { Meeting } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { callFamilyOf } from './callFamilyOf';

type Params = {
  readonly source: Meeting;
};

export const removeEmptySource = async ({ source }: Params): Promise<boolean> => {
  if (callFamilyOf({ meeting: source }) === null) {
    return false;
  }
  const reports = await listMeetingIdsWithReport({ db: tauriDatabase });
  const notes = await listMeetingNoteCounts({ db: tauriDatabase });
  const hasNotes = notes.some((entry) => entry.meetingId === source.id && entry.noteCount > 0);
  if (reports.includes(source.id) || hasNotes) {
    return false;
  }
  return deleteMeetingIfNoCapture({ db: tauriDatabase, meetingId: source.id });
};

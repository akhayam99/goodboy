import { listReminderEntriesOfMeeting } from '@goodboy/db';
import {
  listMeetingCaptureSpans,
  listMeetingSpeakers,
  listMeetingTextFacts,
  readMeeting,
  readMeetingReport,
  readMeetingTranscript,
} from '@goodboy/db/meetings';
import type { MeetingId } from '@goodboy/types';
import { meetingStateOf } from '../../../features/meetings/meetingStateOf';
import { tauriDatabase } from '../../../shared/lib/db';
import type { MeetingPageDetail } from './state';

type Params = {
  readonly meetingId: MeetingId;
};

export const readMeetingDetail = async ({
  meetingId,
}: Params): Promise<MeetingPageDetail | null> => {
  const db = tauriDatabase;
  const meeting = await readMeeting({ db, meetingId });
  if (meeting === null) {
    return null;
  }
  const [entries, report, lines, speakers, captures, facts] = await Promise.all([
    listReminderEntriesOfMeeting({ db, meetingId }),
    readMeetingReport({ db, meetingId }),
    readMeetingTranscript({ db, meetingId }),
    listMeetingSpeakers({ db, meetingId }),
    listMeetingCaptureSpans({ db, meetingId }),
    listMeetingTextFacts({ db }),
  ]);
  const notes = entries.filter((entry) => entry.kind === 'note');
  const state = meetingStateOf({
    meeting,
    noteCount: notes.length,
    fact: facts.find((fact) => fact.meetingId === meetingId) ?? null,
    hasReport: report !== null,
  });
  return { state, notes, lines, speakers, captures, report };
};

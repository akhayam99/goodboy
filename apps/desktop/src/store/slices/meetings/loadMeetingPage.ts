import { listReminderEntriesOfMeeting } from '@goodboy/db';
import {
  listMeetingSpeakers,
  listMeetingTextFacts,
  readMeeting,
  readMeetingReport,
  readMeetingTranscript,
} from '@goodboy/db/meetings';
import type { MeetingId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { meetingStateOf } from '../../../features/meetings/meetingStateOf';
import { CHECK_STATE } from '../notifications/errorRecovery';
import type { SliceDeps } from '../../slice-types';
import { meetingsWrites } from './meetingsWrites';
import { readRetentionDays } from './readRetentionDays';

type Params = {
  readonly meetingId: MeetingId;
  readonly now: number;
};

export const loadMeetingPage = ({ set, get }: SliceDeps) => {
  return async ({ meetingId, now }: Params): Promise<void> => {
    const claimed = meetingsWrites.loads.claim({ key: meetingsWrites.pageKey({ meetingId }) });
    const isShown = (): boolean => {
      const view = get().meetingsView;
      return claimed.isCurrent() && view.kind === 'meeting' && view.meetingId === meetingId;
    };
    try {
      const db = tauriDatabase;
      const retentionDays = await readRetentionDays({ get });
      const meeting = await readMeeting({ db, meetingId });
      if (meeting === null) {
        if (isShown()) {
          set({ meetingPage: { status: 'deleted', meetingId } });
        }
        return;
      }
      const [entries, report, lines, speakers, facts] = await Promise.all([
        listReminderEntriesOfMeeting({ db, meetingId }),
        readMeetingReport({ db, meetingId }),
        readMeetingTranscript({ db, meetingId }),
        listMeetingSpeakers({ db, meetingId }),
        listMeetingTextFacts({ db }),
      ]);
      if (!isShown()) {
        return;
      }
      const notes = entries.filter((entry) => entry.kind === 'note');
      const state = meetingStateOf({
        meeting,
        noteCount: notes.length,
        fact: facts.find((fact) => fact.meetingId === meetingId) ?? null,
        hasReport: report !== null,
        retentionDays,
        now,
      });
      set({
        meetingPage: {
          status: 'ready',
          meetingId,
          detail: { state, notes, lines, speakers, report },
        },
      });
    } catch (error) {
      if (!isShown()) {
        return;
      }
      await get().reportError({
        recovery: CHECK_STATE,
        title: "Couldn't load this meeting",
        error,
      });
    }
  };
};

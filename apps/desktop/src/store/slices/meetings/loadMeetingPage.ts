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
import { tauriDatabase } from '../../../shared/lib/db';
import { meetingStateOf } from '../../../features/meetings/meetingStateOf';
import { CHECK_STATE } from '../notifications/errorRecovery';
import type { SliceDeps } from '../../slice-types';
import { isMeetingOpen } from './isMeetingOpen';
import { meetingsWrites } from './meetingsWrites';

type Params = {
  readonly meetingId: MeetingId;
};

export const loadMeetingPage = ({ set, get }: SliceDeps) => {
  return async ({ meetingId }: Params): Promise<void> => {
    const claimed = meetingsWrites.loads.claim({ key: meetingsWrites.pageKey({ meetingId }) });
    const isShown = (): boolean => {
      const state = get();
      return (
        claimed.isCurrent() &&
        state.meetingPage?.meetingId === meetingId &&
        isMeetingOpen({ state, meetingId })
      );
    };
    try {
      const db = tauriDatabase;
      const meeting = await readMeeting({ db, meetingId });
      if (meeting === null) {
        if (isShown()) {
          set({ meetingPage: { status: 'deleted', meetingId } });
        }
        return;
      }
      const [entries, report, lines, speakers, captures, facts] = await Promise.all([
        listReminderEntriesOfMeeting({ db, meetingId }),
        readMeetingReport({ db, meetingId }),
        readMeetingTranscript({ db, meetingId }),
        listMeetingSpeakers({ db, meetingId }),
        listMeetingCaptureSpans({ db, meetingId }),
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
      });
      set({
        meetingPage: {
          status: 'ready',
          meetingId,
          detail: { state, notes, lines, speakers, captures, report },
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

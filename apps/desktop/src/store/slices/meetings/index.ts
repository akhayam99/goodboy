import type { SliceDeps } from '../../slice-types';
import { addMeetingActionTodo } from './addMeetingActionTodo';
import { addMeetingNote } from './addMeetingNote';
import { closeMeetings } from './closeMeetings';
import { deleteAllMeetingTranscripts } from './deleteAllMeetingTranscripts';
import { deleteMeetingForGood } from './deleteMeetingForGood';
import { loadMeetingPage } from './loadMeetingPage';
import { loadMeetings } from './loadMeetings';
import { prepareMeetingReport } from './prepareMeetingReport';
import { readMeetingReportInput } from './readMeetingReportInput';
import { nameMeetingSpeaker } from './nameMeetingSpeaker';
import { viewMeeting } from './viewMeeting';
import { viewMeetingOfEvent } from './viewMeetingOfEvent';
import { showMeetingList } from './showMeetingList';
import { showMeeting } from './showMeeting';
import { startMeetingActionSession } from './startMeetingActionSession';

export const createMeetingsSlice = ({ set, get }: SliceDeps) => ({
  loadMeetings: loadMeetings({ set, get }),
  loadMeetingPage: loadMeetingPage({ set, get }),
  showMeetingList: showMeetingList({ set, get }),
  showMeeting: showMeeting({ set, get }),
  viewMeeting: viewMeeting({ set, get }),
  viewMeetingOfEvent: viewMeetingOfEvent({ set, get }),
  closeMeetings: closeMeetings({ set, get }),
  addMeetingNote: addMeetingNote({ set, get }),
  nameMeetingSpeaker: nameMeetingSpeaker({ set, get }),
  deleteMeetingForGood: deleteMeetingForGood({ set, get }),
  deleteAllMeetingTranscripts: deleteAllMeetingTranscripts({ set, get }),
  prepareMeetingReport: prepareMeetingReport({ set, get }),
  readMeetingReportInput: readMeetingReportInput(),
  addMeetingActionTodo: addMeetingActionTodo({ set, get }),
  startMeetingActionSession: startMeetingActionSession({ set, get }),
});

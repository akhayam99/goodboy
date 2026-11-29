import type { SliceDeps } from '../../slice-types';
import { addMeetingActionTodo } from './addMeetingActionTodo';
import { addMeetingNote } from './addMeetingNote';
import { askMeeting } from './askMeeting';
import { closeMeetings } from './closeMeetings';
import { deleteAllMeetingTranscripts } from './deleteAllMeetingTranscripts';
import { deleteMeetingForGood } from './deleteMeetingForGood';
import { loadMeetingPage } from './loadMeetingPage';
import { loadMeetings } from './loadMeetings';
import { prepareMeetingReport } from './prepareMeetingReport';
import { readMeetingReportInput } from './readMeetingReportInput';
import { removeMeetingLines } from './removeMeetingLines';
import { nameMeetingSpeaker } from './nameMeetingSpeaker';
import { viewMeeting } from './viewMeeting';
import { viewMeetingOfEvent } from './viewMeetingOfEvent';
import { notifyMeetingWarnings } from './notifyMeetingWarnings';
import { showMeetingList } from './showMeetingList';
import { runMeetingsSweep } from './runMeetingsSweep';
import { setMeetingCanAskRead } from './setMeetingCanAskRead';
import { setMeetingKept } from './setMeetingKept';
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
  askMeeting: askMeeting({ set, get }),
  nameMeetingSpeaker: nameMeetingSpeaker({ set, get }),
  setMeetingCanAskRead: setMeetingCanAskRead({ set, get }),
  setMeetingKept: setMeetingKept({ set, get }),
  deleteMeetingForGood: deleteMeetingForGood({ set, get }),
  deleteAllMeetingTranscripts: deleteAllMeetingTranscripts({ set, get }),
  runMeetingsSweep: runMeetingsSweep({ set, get }),
  notifyMeetingWarnings: notifyMeetingWarnings({ set, get }),
  prepareMeetingReport: prepareMeetingReport({ set, get }),
  readMeetingReportInput: readMeetingReportInput(),
  removeMeetingLines: removeMeetingLines({ set, get }),
  addMeetingActionTodo: addMeetingActionTodo({ set, get }),
  startMeetingActionSession: startMeetingActionSession({ set, get }),
});

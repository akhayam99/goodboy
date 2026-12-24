import type { SliceDeps } from '../../slice-types';
import { addMeetingActionTodo } from './addMeetingActionTodo';
import { addMeetingNote } from './addMeetingNote';
import { closeMeetings } from './closeMeetings';
import { deleteAllMeetingTranscripts } from './deleteAllMeetingTranscripts';
import { deleteMeetingWithUndo } from './deleteMeetingWithUndo';
import { loadMeetingPage } from './loadMeetingPage';
import { loadMeetings } from './loadMeetings';
import { prepareMeetingReport } from './prepareMeetingReport';
import { readMeetingById } from './readMeetingById';
import { readMeetingReportInput } from './readMeetingReportInput';
import { removeMeetingLines } from './removeMeetingLines';
import { restoreMeeting } from './restoreMeeting';
import { restoreMeetingLines } from './restoreMeetingLines';
import { restoreMeetingReport } from './restoreMeetingReport';
import { stopMeetingReport } from './stopMeetingReport';
import { nameMeetingSpeaker } from './nameMeetingSpeaker';
import { viewMeeting } from './viewMeeting';
import { viewMeetingOfEvent } from './viewMeetingOfEvent';
import { ensureEventMeeting } from './ensureEventMeeting';
import { showMeetingDetail } from './showMeetingDetail';
import { openMeetingDrawer } from './openMeetingDrawer';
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
  ensureEventMeeting: ensureEventMeeting({ set, get }),
  showMeetingDetail: showMeetingDetail({ set, get }),
  openMeetingDrawer: openMeetingDrawer({ set, get }),
  closeMeetings: closeMeetings({ set, get }),
  addMeetingNote: addMeetingNote({ set, get }),
  nameMeetingSpeaker: nameMeetingSpeaker({ set, get }),
  deleteMeetingWithUndo: deleteMeetingWithUndo({ set, get }),
  restoreMeeting: restoreMeeting({ set, get }),
  removeMeetingLines: removeMeetingLines({ set, get }),
  restoreMeetingLines: restoreMeetingLines({ set, get }),
  deleteAllMeetingTranscripts: deleteAllMeetingTranscripts({ set, get }),
  prepareMeetingReport: prepareMeetingReport({ set, get }),
  stopMeetingReport: stopMeetingReport({ set, get }),
  restoreMeetingReport: restoreMeetingReport({ set, get }),
  readMeetingById: readMeetingById(),
  readMeetingReportInput: readMeetingReportInput(),
  addMeetingActionTodo: addMeetingActionTodo({ set, get }),
  startMeetingActionSession: startMeetingActionSession({ set, get }),
});

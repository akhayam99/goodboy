import type { SliceDeps } from '../../slice-types';
import { addMeetingNote } from './addMeetingNote';
import { closeMeetings } from './closeMeetings';
import { deleteAllMeetingTranscripts } from './deleteAllMeetingTranscripts';
import { deleteMeetingForGood } from './deleteMeetingForGood';
import { loadMeetingPage } from './loadMeetingPage';
import { loadMeetings } from './loadMeetings';
import { openMeeting } from './openMeeting';
import { openMeetingForEvent } from './openMeetingForEvent';
import { openMeetings } from './openMeetings';
import { runMeetingsSweep } from './runMeetingsSweep';
import { setMeetingCanAskRead } from './setMeetingCanAskRead';
import { setMeetingKept } from './setMeetingKept';

export const createMeetingsSlice = ({ set, get }: SliceDeps) => ({
  loadMeetings: loadMeetings({ set, get }),
  loadMeetingPage: loadMeetingPage({ set, get }),
  openMeetings: openMeetings({ set, get }),
  openMeeting: openMeeting({ set, get }),
  openMeetingForEvent: openMeetingForEvent({ set, get }),
  closeMeetings: closeMeetings({ set, get }),
  addMeetingNote: addMeetingNote({ set, get }),
  setMeetingCanAskRead: setMeetingCanAskRead({ set, get }),
  setMeetingKept: setMeetingKept({ set, get }),
  deleteMeetingForGood: deleteMeetingForGood({ set, get }),
  deleteAllMeetingTranscripts: deleteAllMeetingTranscripts({ set, get }),
  runMeetingsSweep: runMeetingsSweep({ set, get }),
});

export { meetingsInitialState } from './state';

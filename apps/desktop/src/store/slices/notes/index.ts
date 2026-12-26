import type { SliceDeps } from '../../slice-types';
import { closeNotes } from './closeNotes';
import { editNote } from './editNote';
import { leaveNote } from './leaveNote';
import { loadNoteDraft } from './loadNoteDraft';
import { loadNoteEdit } from './loadNoteEdit';
import { openNotes } from './openNotes';
import { saveNoteEdit } from './saveNoteEdit';
import { setNoteDraft } from './setNoteDraft';
import { settleNoteEdit } from './settleNoteEdit';

export const createNotesSlice = ({ set, get }: SliceDeps) => ({
  openNotes: openNotes({ set }),
  closeNotes: closeNotes({ set }),
  setNoteDraft: setNoteDraft({ set }),
  loadNoteDraft: loadNoteDraft({ set, get }),
  loadNoteEdit: loadNoteEdit({ set, get }),
  editNote: editNote({ set, get }),
  saveNoteEdit: saveNoteEdit({ set, get }),
  leaveNote: leaveNote({ set, get }),
  settleNoteEdit: settleNoteEdit({ set, get }),
});

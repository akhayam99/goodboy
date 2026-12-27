import { isSameWords } from '../../../features/capture/isSameWords';
import { noteWordsOf } from '../../../features/capture/noteWordsOf';
import type { SliceDeps } from '../../slice-types';
import { putNoteEdit } from './putNoteEdit';
import type { EditNoteParams } from './types';

export const editNote = ({ set, get }: SliceDeps) => {
  return ({ entryId, full }: EditNoteParams): void => {
    const earlier = get().noteEdits[entryId];
    if (earlier !== undefined) {
      putNoteEdit({ set, entryId, edit: { ...earlier, full } });
      return;
    }
    const entry = get().captureEntries.find((candidate) => candidate.id === entryId);
    if (entry === undefined) {
      return;
    }
    const base = { text: entry.text, body: entry.body };
    if (isSameWords({ a: base, b: noteWordsOf({ full }) })) {
      return;
    }
    putNoteEdit({
      set,
      entryId,
      edit: { workspaceId: entry.workspaceId, full, base, status: 'typing' },
    });
  };
};

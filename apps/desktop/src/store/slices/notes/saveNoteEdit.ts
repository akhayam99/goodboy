import { isSameWords } from '../../../features/capture/isSameWords';
import { noteWordsOf } from '../../../features/capture/noteWordsOf';
import { createSerialQueue } from '../../runtime/state-writes/serialQueue';
import type { SliceDeps } from '../../slice-types';
import { putNoteEdit } from './putNoteEdit';
import type { NoteEditParams } from './types';

const edits = createSerialQueue();

export const saveNoteEdit = ({ set, get }: SliceDeps) => {
  return ({ entryId }: NoteEditParams): Promise<void> =>
    edits.run({
      key: entryId,
      task: async () => {
        const edit = get().noteEdits[entryId];
        if (edit === undefined || edit.status === 'changed' || edit.status === 'gone') {
          return;
        }
        const next = noteWordsOf({ full: edit.full });
        if (next.text === '') {
          return;
        }
        if (isSameWords({ a: edit.base, b: next })) {
          putNoteEdit({ set, entryId, edit: null });
          return;
        }
        const result = await get().saveCaptureWords({
          workspaceId: edit.workspaceId,
          entryId,
          expected: edit.base,
          next,
        });
        const typed = get().noteEdits[entryId] ?? edit;
        if (!result.isOk) {
          putNoteEdit({ set, entryId, edit: { ...typed, status: 'failed' } });
          return;
        }
        if (result.value.kind !== 'saved') {
          putNoteEdit({ set, entryId, edit: { ...typed, status: result.value.kind } });
          return;
        }
        const isStillTyping = !isSameWords({ a: next, b: noteWordsOf({ full: typed.full }) });
        putNoteEdit({
          set,
          entryId,
          edit: isStillTyping ? { ...typed, base: next, status: 'typing' } : null,
        });
      },
    });
};

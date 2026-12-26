import type { ReminderId } from '@goodboy/types';
import { storedNoteEdits } from '../../../features/capture/drafts/storedNoteEdits';
import type { NoteEdit } from './state';
import type { SetFn } from './types';

type Params = {
  readonly set: SetFn;
  readonly entryId: ReminderId;
  readonly edit: NoteEdit | null;
};

export const putNoteEdit = ({ set, entryId, edit }: Params): void => {
  storedNoteEdits.write({ entryId, edit });
  set((state) => {
    const { [entryId]: _dropped, ...rest } = state.noteEdits;
    return { noteEdits: edit === null ? rest : { ...rest, [entryId]: edit } };
  });
};

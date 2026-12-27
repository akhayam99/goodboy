import type { ReminderId, WorkspaceId } from '@goodboy/types';
import type { NoteChoice } from '../../../features/capture/noteChoice';
import type { NoteWords } from '../../../features/capture/noteWords';

export type NoteDraft = Readonly<{
  text: string;
  choice: NoteChoice;
  savedAt: number;
}>;

export type NoteEditStatus = 'typing' | 'failed' | 'changed' | 'gone';

export type NoteEdit = Readonly<{
  workspaceId: WorkspaceId;
  full: string;
  base: NoteWords;
  status: NoteEditStatus;
}>;

export type NotesPanel = Readonly<{
  isOpen: boolean;
  entryId: ReminderId | null;
}>;

export type NotesState = {
  readonly notesPanel: NotesPanel;
  readonly noteDrafts: Readonly<Record<string, NoteDraft>>;
  readonly noteEdits: Readonly<Record<string, NoteEdit>>;
};

export const notesInitialState: NotesState = {
  notesPanel: { isOpen: false, entryId: null },
  noteDrafts: {},
  noteEdits: {},
};

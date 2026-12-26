import type { ComponentType } from 'react';
import { NotesScene } from './NotesScene';
import { LONG_NOTE_ID, MISSED_NOTE_ID } from './notesSceneSeed';

export const NOTES_SCENES = {
  notes: () => <NotesScene kind="day" />,
  'notes-life': () => <NotesScene kind="life" />,
  'notes-empty': () => <NotesScene kind="empty" />,
  'notes-write': () => <NotesScene kind="day" text="Call Robin about ledger-core tomorrow at 9" />,
  'notes-correct': () => <NotesScene kind="day" text="call the bank at 5" press={['Day']} />,
  'notes-repeat': () => <NotesScene kind="day" text="every Monday at 9 check the backups" />,
  'notes-missed': () => <NotesScene kind="life" entryId={MISSED_NOTE_ID} />,
  'notes-elsewhere': () => <NotesScene kind="elsewhere" />,
  'notes-late-dot': () => <NotesScene kind="elsewhere" isClosed />,
  'notes-find': () => <NotesScene kind="life" text="settlement" />,
  'notes-open': () => <NotesScene kind="day" entryId="scene-note-mara" press={['Later']} />,
  'notes-long': () => <NotesScene kind="life" entryId={LONG_NOTE_ID} />,
} satisfies Readonly<Record<string, ComponentType>>;

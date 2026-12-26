import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReminderEntry, ReminderId } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import type { NoteEditStatus } from '../../../../../../store/slices/notes/state';
import { isSameWords } from '../../../../isSameWords';
import { noteFullOf } from '../../../../noteFullOf';
import { noteWordsOf } from '../../../../noteWordsOf';

type Params = {
  readonly entryId: ReminderId;
  readonly entry: ReminderEntry | null;
};

export type NoteEditor = Readonly<{
  full: string;
  status: NoteEditStatus | null;
  setFull: (next: string) => void;
  save: () => Promise<void>;
}>;

const SAVE_AFTER_MS = 400;

export const useNoteEditor = ({ entryId, entry }: Params): NoteEditor => {
  const edit = useAppStore((state) => state.noteEdits[entryId]);
  const [full, setLocal] = useState(
    () => edit?.full ?? (entry === null ? '' : noteFullOf({ words: entry })),
  );
  const fullRef = useRef(full);
  fullRef.current = full;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    useAppStore.getState().loadNoteEdit({ entryId });
    const kept = useAppStore.getState().noteEdits[entryId];
    if (kept !== undefined) {
      setLocal(kept.full);
    }
    const leave = (): void => {
      clearTimeout(timer.current);
      void useAppStore.getState().leaveNote({ entryId });
    };
    const keep = (): void => void useAppStore.getState().saveNoteEdit({ entryId });
    window.addEventListener('pagehide', keep);
    return () => {
      window.removeEventListener('pagehide', keep);
      leave();
    };
  }, [entryId]);

  const isEdited = edit !== undefined;
  useEffect(() => {
    if (isEdited || entry === null) {
      return;
    }
    if (!isSameWords({ a: entry, b: noteWordsOf({ full: fullRef.current }) })) {
      setLocal(noteFullOf({ words: entry }));
    }
  }, [entry, isEdited]);

  const setFull = useCallback(
    (next: string) => {
      setLocal(next);
      useAppStore.getState().editNote({ entryId, full: next });
      clearTimeout(timer.current);
      timer.current = setTimeout(
        () => void useAppStore.getState().saveNoteEdit({ entryId }),
        SAVE_AFTER_MS,
      );
    },
    [entryId],
  );

  const save = useCallback(async (): Promise<void> => {
    clearTimeout(timer.current);
    await useAppStore.getState().saveNoteEdit({ entryId });
  }, [entryId]);

  return { full, status: edit?.status ?? null, setFull, save };
};

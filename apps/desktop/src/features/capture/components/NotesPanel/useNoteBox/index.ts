import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { WorkspaceId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import { useCallQuietStore } from '../../../../notifications/away/callQuietStore';
import { captureDraftOf, type CaptureDraft } from '../../../captureDraftOf';
import { captureLinksOf, type ResolvedLinks } from '../../../captureLinksOf';
import { captureSaveOf } from '../../../captureSaveOf';
import { noteWordsOf } from '../../../noteWordsOf';
import { parseCapture } from '../../../parse/parseCapture';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly onSaved: () => void;
};

export type NoteBoxModel = Readonly<{
  text: string;
  now: number;
  draft: CaptureDraft;
  links: ResolvedLinks;
  error: string | null;
  isSaving: boolean;
  setText: (next: string) => void;
  unlinkCall: () => void;
  save: () => Promise<void>;
}>;

type ErrorParams = {
  readonly error: unknown;
};

const FAILED = "Couldn't save the note. Your text is still here.";

const failureTextOf = ({ error }: ErrorParams): string =>
  error instanceof Error && error.message !== '' ? `${FAILED} ${error.message}` : FAILED;

export const useNoteBox = ({ workspaceId, onSaved }: Params): NoteBoxModel => {
  const text = useAppStore((state) => state.noteDrafts[workspaceId]?.text ?? '');
  const [isCallLinked, setCallLinked] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const isSavingRef = useRef(false);
  const [now, setNow] = useState(() => Date.now());
  const events = useAppStore((state) => state.calendarDay?.events ?? EMPTY_ARRAY);
  const projects = useAppStore(
    useShallow((state) => state.projects.filter((project) => project.workspaceId === workspaceId)),
  );
  const quiet = useCallQuietStore((state) => state.quiet);
  const call = useMemo(
    () => (quiet === null ? null : (events.find((event) => event.id === quiet.eventId) ?? null)),
    [quiet, events],
  );
  const words = useMemo(() => noteWordsOf({ full: text }), [text]);
  const draft = useMemo(
    () =>
      captureDraftOf({ parsed: parseCapture({ text: words.text, now }), kindOverride: null, now }),
    [words.text, now],
  );
  const links = useMemo(
    () =>
      captureLinksOf({
        meetingWord: draft.meetingWord,
        repoWord: draft.repoWord,
        events,
        projects,
        call,
        isCallLinked,
      }),
    [draft.meetingWord, draft.repoWord, events, projects, call, isCallLinked],
  );

  useEffect(() => {
    void useAppStore.getState().loadNoteDraft({ workspaceId });
  }, [workspaceId]);

  const setText = useCallback(
    (next: string) => {
      setNow(Date.now());
      setError(null);
      useAppStore.getState().setNoteDraft({
        workspaceId,
        draft: next === '' ? null : { text: next, savedAt: Date.now() },
      });
    },
    [workspaceId],
  );

  const save = useCallback(async (): Promise<void> => {
    if (isSavingRef.current || words.text === '') {
      return;
    }
    isSavingRef.current = true;
    setIsSaving(true);
    const result = await useAppStore
      .getState()
      .addCaptureEntry({ ...captureSaveOf({ workspaceId, draft, links }), body: words.body });
    isSavingRef.current = false;
    setIsSaving(false);
    if (!result.isOk) {
      setError(failureTextOf({ error: result.error }));
      return;
    }
    setError(null);
    if (useAppStore.getState().noteDrafts[workspaceId]?.text !== text) {
      return;
    }
    useAppStore.getState().setNoteDraft({ workspaceId, draft: null });
    onSaved();
  }, [draft, links, words, text, workspaceId, onSaved]);

  return {
    text,
    now,
    draft,
    links,
    error,
    isSaving,
    setText,
    unlinkCall: () => setCallLinked(false),
    save,
  };
};

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { WorkspaceId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import type { NoteDraft } from '../../../../../store/slices/notes/state';
import { dayStartOf } from '../../../../calendar/dayStartOf';
import { useCallQuietStore } from '../../../../notifications/away/callQuietStore';
import { captureDraftOf, type CaptureDraft } from '../../../captureDraftOf';
import { captureLinksOf, type ResolvedLinks } from '../../../captureLinksOf';
import { captureSaveOf } from '../../../captureSaveOf';
import { NO_NOTE_CHOICE } from '../../../noteChoice';
import { noteDueOf, type NoteDue } from '../../../noteDueOf';
import { dayMinutesOf } from '../../../dayMinutesOf';
import { noteWordsOf } from '../../../noteWordsOf';
import { parseCapture } from '../../../parse/parseCapture';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly onSaved: () => void;
};

export type NoteBoxModel = Readonly<{
  text: string;
  now: number;
  lineStart: number;
  due: NoteDue | null;
  draft: CaptureDraft;
  links: ResolvedLinks;
  error: string | null;
  isSaving: boolean;
  setText: (next: string) => void;
  chooseDay: (params: DayParams) => void;
  chooseMinutes: (params: MinutesParams) => void;
  onlyOnce: () => void;
  notADate: () => void;
  unlinkCall: () => void;
  save: () => Promise<void>;
}>;

type DayParams = {
  readonly day: number;
};

type MinutesParams = {
  readonly minutes: number;
};

type ErrorParams = {
  readonly error: unknown;
};

const FAILED = "Couldn't save the note. Your text is still here.";

const HOUR_MINUTES = 60;

const failureTextOf = ({ error }: ErrorParams): string =>
  error instanceof Error && error.message !== '' ? `${FAILED} ${error.message}` : FAILED;

export const useNoteBox = ({ workspaceId, onSaved }: Params): NoteBoxModel => {
  const kept = useAppStore((state) => state.noteDrafts[workspaceId]);
  const text = kept?.text ?? '';
  const choice = kept?.choice ?? NO_NOTE_CHOICE;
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
  const parsed = useMemo(() => parseCapture({ text: words.text, now }), [words.text, now]);
  const due = useMemo(() => noteDueOf({ parsed, choice, now }), [parsed, choice, now]);
  const draft = useMemo(() => captureDraftOf({ parsed, due }), [parsed, due]);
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

  const keep = useCallback(
    (next: Pick<NoteDraft, 'text' | 'choice'>) => {
      setNow(Date.now());
      setError(null);
      useAppStore.getState().setNoteDraft({
        workspaceId,
        draft: next.text === '' ? null : { ...next, savedAt: Date.now() },
      });
    },
    [workspaceId],
  );

  const setText = useCallback(
    (next: string) => keep({ text: next, choice: next.trim() === '' ? NO_NOTE_CHOICE : choice }),
    [keep, choice],
  );

  const chooseDay = useCallback(
    ({ day }: DayParams) => {
      const at = Date.now();
      const isToday = day === dayStartOf({ at });
      const hasPassed =
        due !== null && isToday && dayMinutesOf({ at: due.at }) <= dayMinutesOf({ at });
      const minutes = hasPassed ? (new Date(at).getHours() + 1) * HOUR_MINUTES : choice.minutes;
      keep({ text, choice: { ...choice, day, minutes, isOff: false } });
    },
    [keep, text, choice, due],
  );

  const chooseMinutes = useCallback(
    ({ minutes }: MinutesParams) => keep({ text, choice: { ...choice, minutes, isOff: false } }),
    [keep, text, choice],
  );

  const onlyOnce = useCallback(
    () => keep({ text, choice: { ...choice, isRepeatOff: true } }),
    [keep, text, choice],
  );

  const notADate = useCallback(
    () => keep({ text, choice: { ...NO_NOTE_CHOICE, isOff: true } }),
    [keep, text],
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
    lineStart: Math.max(0, text.indexOf(words.text)),
    due,
    draft,
    links,
    error,
    isSaving,
    setText,
    chooseDay,
    chooseMinutes,
    onlyOnce,
    notADate,
    unlinkCall: () => setCallLinked(false),
    save,
  };
};

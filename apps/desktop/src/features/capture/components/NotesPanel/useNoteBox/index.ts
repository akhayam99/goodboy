import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useEscapeLayer } from '@goodboy/ui';
import { useShallow } from 'zustand/react/shallow';
import type { WorkspaceId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import type { NoteDraft } from '../../../../../store/slices/notes/state';
import { dayStartOf } from '../../../../calendar/dayStartOf';
import { useCallQuietStore } from '../../../../notifications/away/callQuietStore';
import type { CaptureDraft } from '../../../captureDraftOf';
import type { ResolvedLinks } from '../../../captureLinksOf';
import { captureSaveOf } from '../../../captureSaveOf';
import { NO_NOTE_CHOICE } from '../../../noteChoice';
import type { NoteDue } from '../../../noteDueOf';
import { dayMinutesOf } from '../../../dayMinutesOf';
import { noteReadingOf, type NoteReading } from '../../../noteReadingOf';
import { awaitLastWords, type LastWordsWait } from '../../../../../shared/dictation/awaitLastWords';
import type { DictationSettled } from '../../../../../shared/dictation/dictationTypes';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly onSaved: () => void;
};

export type NoteBoxModel = Readonly<{
  fieldId: string;
  text: string;
  now: number;
  lineStart: number;
  due: NoteDue | null;
  draft: CaptureDraft;
  links: ResolvedLinks;
  error: string | null;
  isSaving: boolean;
  isWaiting: boolean;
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

type WriteParams = {
  readonly note: NoteReading;
  readonly full: string;
  readonly isCutShort: boolean;
};

type ErrorParams = {
  readonly error: unknown;
};

const FAILED = "Couldn't save the note. Your text is still here.";

const NOTHING_HEARD = 'No words arrived. Say it again, or type it.';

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
  const fieldId = useId();
  const [isWaiting, setIsWaiting] = useState(false);
  const isSavingRef = useRef(false);
  const isMountedRef = useRef(true);
  const stopWaitingRef = useRef<LastWordsWait | null>(null);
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
  const reading = useMemo(
    () => noteReadingOf({ full: text, choice, now, events, projects, call, isCallLinked }),
    [text, choice, now, events, projects, call, isCallLinked],
  );
  const { words, due, draft, links } = reading;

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

  const write = useCallback(
    async ({ note, full, isCutShort }: WriteParams): Promise<void> => {
      isSavingRef.current = true;
      setIsSaving(true);
      const result = await useAppStore.getState().addCaptureEntry({
        ...captureSaveOf({ workspaceId, draft: note.draft, links: note.links }),
        body: note.words.body,
        isCutShort,
      });
      isSavingRef.current = false;
      setIsSaving(false);
      if (!result.isOk) {
        setError(failureTextOf({ error: result.error }));
        return;
      }
      setError(null);
      if (useAppStore.getState().noteDrafts[workspaceId]?.text !== full) {
        return;
      }
      useAppStore.getState().setNoteDraft({ workspaceId, draft: null });
      if (isMountedRef.current) {
        onSaved();
      }
    },
    [workspaceId, onSaved],
  );

  const writeHeard = useCallback(
    async ({ outcome }: DictationSettled): Promise<void> => {
      stopWaitingRef.current = null;
      setIsWaiting(false);
      if (outcome === 'dropped') {
        return;
      }
      const heard = useAppStore.getState().noteDrafts[workspaceId];
      const full = heard?.text ?? '';
      const note = noteReadingOf({
        full,
        choice: heard?.choice ?? NO_NOTE_CHOICE,
        now: Date.now(),
        events,
        projects,
        call,
        isCallLinked,
      });
      if (note.words.text === '') {
        setError(NOTHING_HEARD);
        return;
      }
      await write({ note, full, isCutShort: outcome === 'cut' });
    },
    [workspaceId, events, projects, call, isCallLinked, write],
  );

  const save = useCallback(async (): Promise<void> => {
    if (isSavingRef.current || stopWaitingRef.current !== null) {
      return;
    }
    stopWaitingRef.current = awaitLastWords({
      fieldId,
      onSettled: ({ outcome }) => void writeHeard({ outcome }),
    });
    if (stopWaitingRef.current !== null) {
      setError(null);
      setIsWaiting(true);
      return;
    }
    if (words.text !== '') {
      await write({ note: reading, full: text, isCutShort: false });
    }
  }, [reading, words.text, text, fieldId, write, writeHeard]);

  const leaveWait = useCallback((): void => {
    stopWaitingRef.current?.leave();
    stopWaitingRef.current = null;
    setIsWaiting(false);
  }, []);
  useEscapeLayer(leaveWait, isWaiting);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      stopWaitingRef.current?.giveUp();
    };
  }, []);

  return {
    fieldId,
    text,
    now,
    lineStart: Math.max(0, text.indexOf(words.text)),
    due,
    draft,
    links,
    error,
    isSaving,
    isWaiting,
    setText,
    chooseDay,
    chooseMinutes,
    onlyOnce,
    notADate,
    unlinkCall: () => setCallLinked(false),
    save,
  };
};

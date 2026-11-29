import { useCallback, useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { CalendarEvent, ReminderKind, WorkspaceId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import { useCallQuietStore } from '../../../../notifications/away/callQuietStore';
import { captureDraftOf, type CaptureDraft } from '../../../captureDraftOf';
import { captureLinksOf, type ResolvedLinks } from '../../../captureLinksOf';
import { captureSaveOf } from '../../../captureSaveOf';
import { nextCaptureKindOf } from '../../../nextCaptureKindOf';
import { parseCapture } from '../../../parse/parseCapture';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly onSaved: () => void;
};

export type CaptureComposer = Readonly<{
  text: string;
  now: number;
  draft: CaptureDraft;
  links: ResolvedLinks;
  call: CalendarEvent | null;
  isCallLinked: boolean;
  error: string | null;
  isSaving: boolean;
  setText: (next: string) => void;
  setExample: (next: string) => void;
  cycleKind: () => void;
  setCallLinked: (isLinked: boolean) => void;
  save: () => Promise<void>;
}>;

type ErrorParams = {
  readonly error: unknown;
};

const FAILED = "Couldn't save the line. Your text is still here.";

const failureTextOf = ({ error }: ErrorParams): string =>
  error instanceof Error && error.message !== '' ? error.message : FAILED;

export const useCaptureComposer = ({ workspaceId, onSaved }: Params): CaptureComposer => {
  const [text, setTextState] = useState('');
  const [kindOverride, setKindOverride] = useState<ReminderKind | null>(null);
  const [isCallLinked, setCallLinked] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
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
  const parsed = useMemo(() => parseCapture({ text, now }), [text, now]);
  const draft = useMemo(
    () => captureDraftOf({ parsed, kindOverride, now }),
    [parsed, kindOverride, now],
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

  const setText = useCallback((next: string) => {
    setNow(Date.now());
    setTextState(next);
    setError(null);
  }, []);

  const setExample = useCallback(
    (next: string) => {
      setKindOverride(null);
      setText(next);
    },
    [setText],
  );

  const cycleKind = useCallback(() => {
    setKindOverride(nextCaptureKindOf({ kind: draft.kind }));
  }, [draft.kind]);

  const save = useCallback(async (): Promise<void> => {
    if (isSaving || draft.text === '') {
      return;
    }
    setIsSaving(true);
    const result = await useAppStore
      .getState()
      .addCaptureEntry(captureSaveOf({ workspaceId, draft, links }));
    setIsSaving(false);
    if (!result.isOk) {
      setError(failureTextOf({ error: result.error }));
      return;
    }
    setTextState('');
    setKindOverride(null);
    setError(null);
    onSaved();
  }, [isSaving, draft, links, workspaceId, onSaved]);

  return {
    text,
    now,
    draft,
    links,
    call,
    isCallLinked,
    error,
    isSaving,
    setText,
    setExample,
    cycleKind,
    setCallLinked,
    save,
  };
};

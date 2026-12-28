import { useEffect, useRef } from 'react';
import { useAppStore } from '../../../../store';
import { cardKeyOf } from '../../cardKeyOf';
import { cardStayMsOf } from '../../cardStayMsOf';
import type { CardView } from '../../cardViewOf';
import { endCardStay } from '../../endCardStay';
import { replyNoteLineOf } from '../../reply/replyNoteLineOf';
import { replyNoteOf } from '../../reply/replyNoteOf';
import type { ReplyNote } from '../../reply/replyTypes';

const AFTER_SPEECH_MS = 1_000;

type Params = {
  readonly view: CardView;
  readonly isPaused: boolean;
};

type Shown = {
  readonly key: string;
  readonly at: number;
  readonly wasSpoken: boolean;
  readonly noteKind: ReplyNote['kind'] | null;
  readonly noteAt: number;
};

export const useCardStay = ({ view, isPaused }: Params): void => {
  const isSpeaking = useAppStore((state) => state.voiceReplySpeaking !== null);
  const told = useAppStore((state) => replyNoteOf({ state }));
  const note = told === null ? '' : replyNoteLineOf({ note: told });
  const noteKind = told?.kind === 'was-heard' ? 'heard' : (told?.kind ?? null);
  const viewRef = useRef(view);
  viewRef.current = view;
  const shownRef = useRef<Shown | null>(null);
  const key = cardKeyOf({ view });
  const ms = cardStayMsOf({ view, note });
  const noteMs = (ms ?? 0) - (cardStayMsOf({ view }) ?? 0);
  useEffect(() => {
    const now = Date.now();
    const known = shownRef.current?.key === key ? shownRef.current : null;
    const shown = known ?? { key, at: now, wasSpoken: false, noteKind, noteAt: now };
    const noteAt = shown.noteKind === noteKind ? shown.noteAt : now;
    shownRef.current = { ...shown, wasSpoken: shown.wasSpoken || isSpeaking, noteKind, noteAt };
    if (ms === null || isPaused || isSpeaking) {
      return undefined;
    }
    const wait = shown.wasSpoken
      ? Math.max(AFTER_SPEECH_MS, ms - (now - shown.at), noteMs - (now - noteAt))
      : ms;
    const timer = window.setTimeout(
      () => endCardStay({ getState: useAppStore.getState, view: viewRef.current }),
      wait,
    );
    return () => window.clearTimeout(timer);
  }, [key, ms, noteKind, noteMs, isPaused, isSpeaking]);
};

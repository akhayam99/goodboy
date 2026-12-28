import { useEffect, useRef } from 'react';
import { useAppStore } from '../../../../store';
import { cardKeyOf } from '../../cardKeyOf';
import { cardStayMsOf } from '../../cardStayMsOf';
import type { CardView } from '../../cardViewOf';
import { endCardStay } from '../../endCardStay';
import { replyNoteLineOf } from '../../reply/replyNoteLineOf';
import { replyNoteOf } from '../../reply/replyNoteOf';

const AFTER_SPEECH_MS = 1_000;

type Params = {
  readonly view: CardView;
  readonly isPaused: boolean;
};

type Shown = {
  readonly key: string;
  readonly at: number;
  readonly wasSpoken: boolean;
};

export const useCardStay = ({ view, isPaused }: Params): void => {
  const isSpeaking = useAppStore((state) => state.voiceReplySpeaking !== null);
  const note = useAppStore((state) => {
    const told = replyNoteOf({ state });
    return told === null ? '' : replyNoteLineOf({ note: told });
  });
  const viewRef = useRef(view);
  viewRef.current = view;
  const shownRef = useRef<Shown | null>(null);
  const key = cardKeyOf({ view });
  const ms = cardStayMsOf({ view, note });
  useEffect(() => {
    const known = shownRef.current?.key === key ? shownRef.current : null;
    const shown = known ?? { key, at: Date.now(), wasSpoken: false };
    shownRef.current = { ...shown, wasSpoken: shown.wasSpoken || isSpeaking };
    if (ms === null || isPaused || isSpeaking) {
      return undefined;
    }
    const wait = shown.wasSpoken ? Math.max(AFTER_SPEECH_MS, ms - (Date.now() - shown.at)) : ms;
    const timer = window.setTimeout(
      () => endCardStay({ getState: useAppStore.getState, view: viewRef.current }),
      wait,
    );
    return () => window.clearTimeout(timer);
  }, [key, ms, isPaused, isSpeaking]);
};

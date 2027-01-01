import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { createCardHold, type CardHold } from '../createCardHold';

type Params = {
  readonly scrollerRef: RefObject<HTMLElement | null>;
  readonly settleMs: number;
};

type AskParams = {
  readonly isAskOpen: boolean;
};

type CardKeeper = Pick<CardHold, 'isOn' | 'keep'> &
  Readonly<{
    askOpenedAtRef: RefObject<number | null>;
    note: () => void;
    noteNow: () => void;
    release: () => void;
    releaseForScroll: () => void;
    followAsk: (params: AskParams) => void;
  }>;

export const useCardHold = ({ scrollerRef, settleMs }: Params): CardKeeper => {
  const [hold] = useState(createCardHold);
  const askOpenedAtRef = useRef<number | null>(null);
  const noteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const note = useCallback(() => {
    const el = scrollerRef.current;
    if (
      el !== null &&
      askOpenedAtRef.current !== null &&
      noteTimerRef.current === null &&
      !hold.isOn()
    ) {
      hold.note({ scroller: el });
    }
  }, [hold, scrollerRef]);

  const stopNoteTimer = useCallback(() => {
    if (noteTimerRef.current !== null) {
      clearTimeout(noteTimerRef.current);
      noteTimerRef.current = null;
    }
  }, []);

  const noteNow = useCallback(() => {
    stopNoteTimer();
    note();
  }, [note, stopNoteTimer]);

  const release = useCallback(() => {
    hold.release();
    stopNoteTimer();
  }, [hold, stopNoteTimer]);

  const releaseForScroll = useCallback(() => {
    release();
    noteTimerRef.current = setTimeout(noteNow, settleMs);
  }, [noteNow, release, settleMs]);

  const followAsk = useCallback(
    ({ isAskOpen }: AskParams) => {
      askOpenedAtRef.current = isAskOpen ? Date.now() : null;
      release();
    },
    [release],
  );

  useEffect(() => stopNoteTimer, [stopNoteTimer]);

  return useMemo(
    () => ({
      askOpenedAtRef,
      isOn: hold.isOn,
      keep: hold.keep,
      note,
      noteNow,
      release,
      releaseForScroll,
      followAsk,
    }),
    [followAsk, hold, note, noteNow, release, releaseForScroll],
  );
};

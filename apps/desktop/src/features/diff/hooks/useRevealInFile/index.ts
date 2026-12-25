import { useEffect, useRef, type RefObject } from 'react';
import { appScrollIntoView, useHoldAppScroll } from '@goodboy/ui';
import type { DiffReveal } from '../../components/DiffView/types';
import { placeInView } from '../../lib/placeInView';

type Params = {
  readonly sectionRef: RefObject<HTMLElement | null>;
  readonly reveal: DiffReveal | null;
  readonly isBodyPending: boolean;
  readonly onOpen: () => void;
  readonly onPlaced: () => void;
  readonly onDone: () => void;
};

type SelectorParams = {
  readonly reveal: DiffReveal;
};

const FIND_FRAMES = 20;
const SETTLE_FRAMES = 30;
const STABLE_FRAMES = 3;
const USER_SCROLL_EVENTS = ['wheel', 'touchmove', 'pointerdown', 'keydown'] as const;

const selectorOf = ({ reveal }: SelectorParams): string => {
  if (reveal.spot !== undefined) {
    return `[data-find-line="${reveal.spot}"]`;
  }
  return reveal.threadId === null
    ? `[data-gutter="new:${reveal.line ?? 0}"]`
    : `[data-thread-id="${CSS.escape(reveal.threadId)}"]`;
};

export const useRevealInFile = ({
  sectionRef,
  reveal,
  isBodyPending,
  onOpen,
  onPlaced,
  onDone,
}: Params): void => {
  const holdAppScroll = useHoldAppScroll();
  const handlers = useRef({ onOpen, onPlaced, onDone });
  handlers.current = { onOpen, onPlaced, onDone };
  const isWaiting = isBodyPending && reveal?.spot !== undefined;

  useEffect(() => {
    if (reveal === null) {
      return;
    }
    handlers.current.onOpen();
    if (isWaiting) {
      return;
    }
    const selector = selectorOf({ reveal });
    let misses = 0;
    let frames = 0;
    let stable = 0;
    let frame = 0;
    const listening = new AbortController();
    const finish = (): void => {
      listening.abort();
      handlers.current.onDone();
    };
    const stop = (): void => {
      cancelAnimationFrame(frame);
      finish();
    };
    const tick = (): void => {
      const section = sectionRef.current;
      const target = section?.querySelector<HTMLElement>(selector) ?? null;
      if (target === null) {
        misses += 1;
        if (misses < FIND_FRAMES) {
          frame = requestAnimationFrame(tick);
          return;
        }
        appScrollIntoView({ element: section, block: 'start' });
        finish();
        return;
      }
      if (frames === 0 && reveal.threadId !== null) {
        target.focus({ preventScroll: true });
      }
      holdAppScroll();
      const hasMoved = placeInView({ element: target, section });
      handlers.current.onPlaced();
      frames += 1;
      stable = hasMoved ? 0 : stable + 1;
      if (stable >= STABLE_FRAMES || frames >= SETTLE_FRAMES) {
        finish();
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    for (const name of USER_SCROLL_EVENTS) {
      document.addEventListener(name, stop, {
        capture: true,
        passive: true,
        signal: listening.signal,
      });
    }
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      listening.abort();
    };
  }, [holdAppScroll, isWaiting, reveal, sectionRef]);
};

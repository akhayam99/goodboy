import { useEffect, useRef, type RefObject } from 'react';
import { appScrollIntoView } from '@goodboy/ui';

type Params = {
  readonly endRef: RefObject<HTMLElement | null>;
  readonly isActive: boolean;
  readonly contentLength: number;
  readonly turnCount: number;
};

type ScrollParams = {
  readonly target: EventTarget | null;
};

const PIN_SLACK_PX = 48;

type ScrollerParams = {
  readonly from: HTMLElement | null;
};

const scrollerOf = ({ from }: ScrollerParams): HTMLElement | null => {
  let node = from?.parentElement ?? null;
  while (node !== null) {
    const overflow = getComputedStyle(node).overflowY;
    if (overflow === 'auto' || overflow === 'scroll') {
      return node;
    }
    node = node.parentElement;
  }
  return null;
};

export const useAskFollow = ({ endRef, isActive, contentLength, turnCount }: Params): void => {
  const isPinnedRef = useRef(true);
  const lastTopRef = useRef(0);

  useEffect(() => {
    if (!isActive) {
      return;
    }
    const onScroll = ({ target }: ScrollParams) => {
      const scroller = target;
      if (!(scroller instanceof HTMLElement) || !scroller.contains(endRef.current)) {
        return;
      }
      const top = scroller.scrollTop;
      const isAtEnd = scroller.scrollHeight - top - scroller.clientHeight <= PIN_SLACK_PX;
      isPinnedRef.current = isAtEnd && top >= lastTopRef.current;
      lastTopRef.current = top;
    };
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => document.removeEventListener('scroll', onScroll, { capture: true });
  }, [endRef, isActive]);

  useEffect(() => {
    const end = endRef.current;
    if (!isActive || end === null || typeof ResizeObserver === 'undefined') {
      return;
    }
    const watcher = new ResizeObserver(() => {
      if (isPinnedRef.current) {
        appScrollIntoView({ element: end, block: 'end' });
      }
    });
    const scroller = scrollerOf({ from: end });
    if (scroller !== null) {
      watcher.observe(scroller);
    }
    if (end.parentElement !== null) {
      watcher.observe(end.parentElement);
    }
    return () => watcher.disconnect();
  }, [endRef, isActive]);

  useEffect(() => {
    isPinnedRef.current = true;
    lastTopRef.current = 0;
    appScrollIntoView({ element: endRef.current, block: 'end' });
  }, [endRef, turnCount]);

  useEffect(() => {
    if (!isPinnedRef.current) {
      return;
    }
    appScrollIntoView({ element: endRef.current, block: 'end' });
  }, [endRef, contentLength]);
};

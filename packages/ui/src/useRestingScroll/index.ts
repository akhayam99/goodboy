import { useLayoutEffect, type RefObject } from 'react';

type Params = {
  readonly viewportRef: RefObject<HTMLElement | null>;
  readonly top: number;
  readonly resetKey: string;
};

const USER_EVENTS = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

export const useRestingScroll = ({ viewportRef, top, resetKey }: Params): void => {
  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (viewport === null) {
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    const rest = () => {
      viewport.scrollTop = Math.max(0, top);
    };
    const stop = () => controller.abort();
    rest();
    const resize = new ResizeObserver(rest);
    resize.observe(viewport);
    for (const event of USER_EVENTS) {
      viewport.addEventListener(event, stop, { signal, passive: true });
    }
    signal.addEventListener('abort', () => resize.disconnect());
    return () => controller.abort();
  }, [viewportRef, top, resetKey]);
};

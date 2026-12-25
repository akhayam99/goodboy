import { useEffect, type RefObject } from 'react';

const USER_SCROLL_EVENTS = ['wheel', 'touchmove', 'pointerdown', 'keydown'] as const;

type Params = {
  readonly viewportRef: RefObject<HTMLElement | null>;
  readonly lockedPath: RefObject<string | null>;
  readonly onTakeOver: () => void;
  readonly onScrolled: () => void;
};

export const useFollowScroll = ({
  viewportRef,
  lockedPath,
  onTakeOver,
  onScrolled,
}: Params): void => {
  useEffect(() => {
    const viewport = viewportRef.current;
    if (viewport === null) {
      return;
    }
    let frame: number | null = null;
    const onScroll = () => {
      if (lockedPath.current !== null || frame !== null) {
        return;
      }
      frame = requestAnimationFrame(() => {
        frame = null;
        onScrolled();
      });
    };
    for (const name of USER_SCROLL_EVENTS) {
      viewport.addEventListener(name, onTakeOver, { passive: true });
    }
    viewport.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      for (const name of USER_SCROLL_EVENTS) {
        viewport.removeEventListener(name, onTakeOver);
      }
      viewport.removeEventListener('scroll', onScroll);
      if (frame !== null) {
        cancelAnimationFrame(frame);
      }
    };
  }, [lockedPath, onScrolled, onTakeOver, viewportRef]);
};

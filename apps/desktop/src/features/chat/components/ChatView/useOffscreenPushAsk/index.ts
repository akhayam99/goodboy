import { useLayoutEffect, useState, type RefObject } from 'react';

export const PUSH_ASK_ATTRIBUTE = 'data-push-ask';

export type OffscreenPushAsk = Readonly<{
  isForce: boolean;
  isAbove: boolean;
}>;

type Params = {
  readonly scrollerRef: RefObject<HTMLElement | null>;
};

type ShowParams = {
  readonly next: OffscreenPushAsk | null;
};

type SameParams = {
  readonly previous: OffscreenPushAsk | null;
  readonly next: OffscreenPushAsk | null;
};

const isSameAsk = ({ previous, next }: SameParams): boolean =>
  previous === next ||
  (previous !== null &&
    next !== null &&
    previous.isForce === next.isForce &&
    previous.isAbove === next.isAbove);

export const useOffscreenPushAsk = ({ scrollerRef }: Params): OffscreenPushAsk | null => {
  const [ask, setAsk] = useState<OffscreenPushAsk | null>(null);

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (scroller === null || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const show = ({ next }: ShowParams) =>
      setAsk((previous) => (isSameAsk({ previous, next }) ? previous : next));
    let target: Element | null = null;
    const seen = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        if (entry === undefined || entry.target !== target) {
          return;
        }
        if (entry.isIntersecting) {
          show({ next: null });
          return;
        }
        const rootTop = entry.rootBounds?.top ?? scroller.getBoundingClientRect().top;
        show({
          next: {
            isForce: entry.target.getAttribute(PUSH_ASK_ATTRIBUTE) === 'force',
            isAbove: entry.boundingClientRect.top < rootTop,
          },
        });
      },
      { root: scroller },
    );
    const sync = () => {
      const next = scroller.querySelector(`[${PUSH_ASK_ATTRIBUTE}]`);
      if (next === target) {
        return;
      }
      if (target !== null) {
        seen.unobserve(target);
      }
      target = next;
      if (target === null) {
        show({ next: null });
        return;
      }
      seen.observe(target);
    };
    let frame: number | null = null;
    const scheduleSync = () => {
      if (frame !== null) {
        return;
      }
      frame = requestAnimationFrame(() => {
        frame = null;
        sync();
      });
    };
    const mutate = new MutationObserver(scheduleSync);
    mutate.observe(scroller, { childList: true, subtree: true });
    sync();
    return () => {
      if (frame !== null) {
        cancelAnimationFrame(frame);
      }
      mutate.disconnect();
      seen.disconnect();
    };
  }, [scrollerRef]);

  return ask;
};

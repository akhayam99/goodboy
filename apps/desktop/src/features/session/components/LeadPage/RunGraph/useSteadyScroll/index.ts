import { useEffect, useRef, type RefObject } from 'react';
import { appScrollTo } from '@goodboy/ui';

type Params = {
  readonly viewportRef: RefObject<HTMLElement | null>;
  readonly contentRef: RefObject<HTMLElement | null>;
  readonly isLive: boolean;
};

type Anchor = Readonly<{
  node: Element;
  top: number;
}>;

const HEAD = '[data-run-head]';
const UNIT = '[data-run-agent], [data-work-entry]';
const END_TOLERANCE_PX = 32;
const MOVED_PX = 0.5;

export const useSteadyScroll = ({ viewportRef, contentRef, isLive }: Params): void => {
  const isLiveRef = useRef(isLive);
  isLiveRef.current = isLive;
  useEffect(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    if (viewport === null || content === null || typeof ResizeObserver === 'undefined') {
      return;
    }
    let pointed: Element | null = null;
    let anchor: Anchor | null = null;
    let isAtEnd = false;
    const headOf = (): Element | null => {
      if (pointed !== null && pointed.isConnected) {
        return pointed;
      }
      const focused = document.activeElement;
      if (focused !== null && focused.matches(HEAD) && content.contains(focused)) {
        return focused;
      }
      const edge = viewport.getBoundingClientRect().top;
      return (
        [...content.querySelectorAll(HEAD)].find(
          (head) => head.getBoundingClientRect().bottom > edge,
        ) ?? null
      );
    };
    const remember = (): void => {
      const node = headOf();
      anchor = node === null ? null : { node, top: node.getBoundingClientRect().top };
      isAtEnd =
        viewport.scrollTop > 0 &&
        viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < END_TOLERANCE_PX;
    };
    const settle = (): void => {
      if (isLiveRef.current && isAtEnd && pointed === null) {
        appScrollTo({ viewport, top: viewport.scrollHeight });
        remember();
        return;
      }
      const isAtTop = viewport.scrollTop <= 0 && pointed === null;
      if (!isAtTop && anchor !== null && anchor.node.isConnected) {
        const moved = anchor.node.getBoundingClientRect().top - anchor.top;
        if (Math.abs(moved) > MOVED_PX) {
          appScrollTo({ viewport, top: viewport.scrollTop + moved });
        }
      }
      remember();
    };
    const observer = new ResizeObserver(settle);
    const listeners = new AbortController();
    const { signal } = listeners;
    observer.observe(content);
    viewport.addEventListener('scroll', remember, { passive: true, signal });
    content.addEventListener(
      'pointermove',
      ({ target }) => {
        const unit = target instanceof Element ? target.closest(UNIT) : null;
        const next = unit?.querySelector(HEAD) ?? null;
        if (next !== pointed) {
          pointed = next;
          remember();
        }
      },
      { passive: true, signal },
    );
    content.addEventListener(
      'pointerleave',
      () => {
        pointed = null;
        remember();
      },
      { signal },
    );
    remember();
    return () => {
      observer.disconnect();
      listeners.abort();
    };
  }, [contentRef, viewportRef]);
};

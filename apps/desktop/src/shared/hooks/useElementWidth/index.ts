import { useCallback, useLayoutEffect, useState } from 'react';

type ElementWidth = {
  readonly ref: (node: HTMLElement | null) => void;
  readonly width: number | null;
};

const SETTLE_EVENTS = ['transitionend', 'animationend'] as const;

export const useElementWidth = (): ElementWidth => {
  const [node, setNode] = useState<HTMLElement | null>(null);
  const [width, setWidth] = useState<number | null>(null);
  const ref = useCallback((next: HTMLElement | null) => setNode(next), []);

  useLayoutEffect(() => {
    if (node === null) {
      return;
    }
    const measure = () => {
      const next = node.getBoundingClientRect().width;
      if (next > 0) {
        setWidth(next);
      }
    };
    measure();
    for (const name of SETTLE_EVENTS) {
      document.addEventListener(name, measure, true);
    }
    const stop = () => {
      for (const name of SETTLE_EVENTS) {
        document.removeEventListener(name, measure, true);
      }
    };
    if (typeof ResizeObserver === 'undefined') {
      return stop;
    }
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry === undefined) {
        return;
      }
      setWidth(entry.contentRect.width);
    });
    observer.observe(node);
    return () => {
      stop();
      observer.disconnect();
    };
  }, [node]);

  return { ref, width };
};

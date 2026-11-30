import { useCallback, useLayoutEffect, useState } from 'react';

type ElementWidth = {
  readonly ref: (node: HTMLElement | null) => void;
  readonly width: number | null;
};

export const useElementWidth = (): ElementWidth => {
  const [node, setNode] = useState<HTMLElement | null>(null);
  const [width, setWidth] = useState<number | null>(null);
  const ref = useCallback((next: HTMLElement | null) => setNode(next), []);

  useLayoutEffect(() => {
    if (node === null) {
      return;
    }
    const first = node.getBoundingClientRect().width;
    if (first > 0) {
      setWidth(first);
    }
    if (typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry === undefined) {
        return;
      }
      setWidth(entry.contentRect.width);
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);

  return { ref, width };
};

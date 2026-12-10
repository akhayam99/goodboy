import { useCallback, useEffect, useState } from 'react';

type BoxWidth = {
  readonly ref: (node: HTMLElement | null) => void;
  readonly width: number | null;
};

export const useBoxWidth = (): BoxWidth => {
  const [node, setNode] = useState<HTMLElement | null>(null);
  const [width, setWidth] = useState<number | null>(null);
  const ref = useCallback((next: HTMLElement | null) => setNode(next), []);

  useEffect(() => {
    if (node === null || typeof ResizeObserver === 'undefined') {
      return;
    }
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry === undefined) {
        return;
      }
      const next = entry.contentRect.width;
      if (next > 0) {
        setWidth(next);
      }
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);

  return { ref, width };
};

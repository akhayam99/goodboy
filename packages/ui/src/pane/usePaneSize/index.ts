import { useCallback, useEffect, useState } from 'react';

type PaneSize = {
  readonly ref: (node: HTMLElement | null) => void;
  readonly width: number;
  readonly height: number;
};

export const usePaneSize = (): PaneSize => {
  const [node, setNode] = useState<HTMLElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const ref = useCallback((next: HTMLElement | null) => setNode(next), []);
  useEffect(() => {
    if (node === null || typeof ResizeObserver === 'undefined') {
      return;
    }
    const measure = () => {
      const box = node.getBoundingClientRect();
      setSize((was) =>
        was.width === box.width && was.height === box.height
          ? was
          : { width: box.width, height: box.height },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);
  return { ref, ...size };
};

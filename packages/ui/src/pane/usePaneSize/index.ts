import { useCallback, useEffect, useState } from 'react';
import { SPLIT_DRAG_ATTRIBUTE } from '../../splitDragAttribute';
import { splitDragPhase } from '../../splitDragPhase';

type PaneSize = {
  readonly ref: (node: HTMLElement | null) => void;
  readonly width: number;
  readonly height: number;
  readonly measure: () => void;
};

export const usePaneSize = (): PaneSize => {
  const [node, setNode] = useState<HTMLElement | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const ref = useCallback((next: HTMLElement | null) => setNode(next), []);
  const measure = useCallback(() => {
    if (node === null) {
      return;
    }
    const { width, height } = node.getBoundingClientRect();
    setSize((was) => (was.width === width && was.height === height ? was : { width, height }));
  }, [node]);
  useEffect(() => {
    if (node === null || typeof ResizeObserver === 'undefined') {
      return;
    }
    const measureAtRest = () => {
      if (splitDragPhase() !== 'move') {
        measure();
      }
    };
    measureAtRest();
    const observer = new ResizeObserver(measureAtRest);
    observer.observe(node);
    const release = new MutationObserver(measureAtRest);
    release.observe(document.body, { attributes: true, attributeFilter: [SPLIT_DRAG_ATTRIBUTE] });
    return () => {
      observer.disconnect();
      release.disconnect();
    };
  }, [node, measure]);
  return { ref, ...size, measure };
};

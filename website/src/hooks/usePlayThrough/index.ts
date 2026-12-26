import { useEffect, useRef, useState } from 'react';

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
const COARSE_QUERY = '(hover: none) and (pointer: coarse)';
const VISIBLE_SHARE = 0.25;

type Params = {
  readonly count: number;
  readonly holdMs: number;
  readonly fromPx: number;
};

type ChooseParams = {
  readonly position: number;
};

export const usePlayThrough = <T extends Element = HTMLElement>({
  count,
  holdMs,
  fromPx,
}: Params) => {
  const ref = useRef<T | null>(null);
  const [index, setIndex] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [isHeld, setIsHeld] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const [isManual, setIsManual] = useState(false);

  useEffect(() => {
    const node = ref.current;
    const isByHand =
      window.matchMedia(COARSE_QUERY).matches || window.matchMedia(`(width < ${fromPx}px)`).matches;
    setIsManual(isByHand);
    if (isByHand || window.matchMedia(REDUCED_QUERY).matches) {
      setIsDone(true);
    }
    if (node === null || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry?.isIntersecting === true),
      { threshold: VISIBLE_SHARE },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [fromPx]);

  const isPlaying = isVisible && !isHeld && !isDone;

  useEffect(() => {
    if (!isPlaying) {
      return;
    }
    const timer = window.setTimeout(() => {
      const next = (index + 1) % count;
      setIndex(next);
      if (next === 0) {
        setIsDone(true);
      }
    }, holdMs);
    return () => window.clearTimeout(timer);
  }, [count, holdMs, index, isPlaying]);

  return {
    ref,
    index,
    isPlaying,
    isManual,
    hasStarted: isVisible || index > 0,
    choose: ({ position }: ChooseParams) => {
      setIndex(position);
      setIsDone(true);
    },
    hold: () => setIsHeld(true),
    release: () => setIsHeld(false),
  };
};

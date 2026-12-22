import { useEffect, useState } from 'react';
import { prefersReducedMotion } from '../prefersReducedMotion';

type Params = {
  readonly count: number;
  readonly durationMs: number;
};

export type DecodedWords = {
  readonly settled: number;
  readonly progress: number;
};

export const useDecodedWords = ({ count, durationMs }: Params): DecodedWords => {
  const [settled, setSettled] = useState(count);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    if (count < settled) {
      setSettled(count);
      return;
    }
    if (count === settled) {
      return;
    }
    if (prefersReducedMotion()) {
      setSettled(count);
      return;
    }
    const startedAt = performance.now();
    let frame = 0;
    const step = () => {
      const next = Math.min(1, (performance.now() - startedAt) / durationMs);
      if (next >= 1) {
        setProgress(0);
        setSettled(count);
        return;
      }
      setProgress(next);
      frame = requestAnimationFrame(step);
    };
    setProgress(0);
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [count, settled, durationMs]);

  return { settled: Math.min(settled, count), progress };
};

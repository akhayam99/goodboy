import { useEffect, useRef } from 'react';
import { readIsReduced } from '../readIsReduced';

type Span = readonly [number, number];

type Params = {
  readonly beats: readonly Span[];
  readonly durationMs: number;
  readonly holdMs: number;
};

type BeatParams = {
  readonly progress: number;
  readonly span: Span;
};

type PaintParams = {
  readonly stage: HTMLElement;
  readonly progress: number;
  readonly beats: readonly Span[];
};

const readBeat = ({ progress, span }: BeatParams) => {
  const [start, end] = span;
  const linear = Math.min(1, Math.max(0, (progress - start) / (end - start)));
  return linear * linear * (3 - 2 * linear);
};

const paint = ({ stage, progress, beats }: PaintParams) => {
  stage.style.setProperty('--p', progress.toFixed(4));
  beats.forEach((span, index) => {
    stage.style.setProperty(`--b${index}`, readBeat({ progress, span }).toFixed(4));
  });
  const current = beats.reduce(
    (found, span, index) => (progress >= span[0] - 0.02 ? index : found),
    0,
  );
  stage.dataset.beat = String(current);
};

export const useLoopBeats = ({ beats, durationMs, holdMs }: Params) => {
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (stage === null) {
      return;
    }
    if (readIsReduced() || typeof IntersectionObserver === 'undefined') {
      paint({ stage, progress: 1, beats });
      return;
    }
    let frame = 0;
    let started = 0;
    let isVisible = false;
    const total = durationMs + holdMs;
    const tick = () => {
      const now = performance.now();
      if (started === 0) {
        started = now;
      }
      const elapsed = (now - started) % total;
      paint({ stage, progress: Math.min(1, elapsed / durationMs), beats });
      frame = isVisible ? window.requestAnimationFrame(tick) : 0;
    };
    paint({ stage, progress: 0, beats });
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        if (entry === undefined) {
          return;
        }
        isVisible = entry.isIntersecting;
        if (isVisible && frame === 0) {
          started = 0;
          frame = window.requestAnimationFrame(tick);
        }
      },
      { threshold: 0.4 },
    );
    observer.observe(stage);
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, [beats, durationMs, holdMs]);

  return { stageRef };
};

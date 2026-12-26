import { useEffect, useRef, useState } from 'react';
import { RUN_HOLDS } from '../../pages/home/sections/run/RUN_HOLDS';
import { RUN_PHASES, type RunPhase } from '../../pages/home/sections/run/RunPhase';

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)';
const VISIBLE_SHARE = 0.25;
const RESTING: RunPhase = 'ready';

type ReachedParams = {
  readonly phase: RunPhase;
};

export const useLiveRun = () => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [phase, setPhase] = useState<RunPhase>('scouting');
  const [isVisible, setIsVisible] = useState(false);
  const [isHeld, setIsHeld] = useState(false);
  const index = RUN_PHASES.indexOf(phase);

  useEffect(() => {
    const node = ref.current;
    if (window.matchMedia(REDUCED_QUERY).matches) {
      setPhase(RESTING);
      return;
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
  }, []);

  const next = RUN_PHASES[index + 1];
  const holdMs = RUN_HOLDS[phase];
  const isWaiting = phase === 'plan' && isHeld;

  useEffect(() => {
    if (!isVisible || isWaiting || holdMs === null || next === undefined) {
      return;
    }
    const timer = window.setTimeout(() => setPhase(next), holdMs);
    return () => window.clearTimeout(timer);
  }, [holdMs, isVisible, isWaiting, next]);

  return {
    ref,
    phase,
    isVisible,
    isWaiting,
    hasReached: ({ phase: wanted }: ReachedParams) => index >= RUN_PHASES.indexOf(wanted),
    advance: () => {
      if (next !== undefined) {
        setPhase(next);
      }
    },
    restart: () => setPhase('scouting'),
    hold: () => setIsHeld(true),
    release: () => setIsHeld(false),
  };
};

import { useEffect, useLayoutEffect, useState, type RefObject } from 'react';
import { canAnimate } from '../canAnimate';

type Params = {
  readonly isOpen: boolean;
  readonly elementRef: RefObject<Element | null>;
  readonly exitMs: number;
};

export type Presence = {
  readonly isMounted: boolean;
  readonly isLeaving: boolean;
};

type Phase = {
  readonly wasOpen: boolean;
  readonly isLeaving: boolean;
};

export const usePresence = ({ isOpen, elementRef, exitMs }: Params): Presence => {
  const [phase, setPhase] = useState<Phase>({ wasOpen: isOpen, isLeaving: false });
  const [isAnimatable, setIsAnimatable] = useState(false);

  if (phase.wasOpen !== isOpen) {
    setPhase({ wasOpen: isOpen, isLeaving: !isOpen && isAnimatable });
  }

  useLayoutEffect(() => {
    if (isOpen) {
      setIsAnimatable(canAnimate({ element: elementRef.current }));
    }
  }, [isOpen, elementRef]);

  useEffect(() => {
    if (!phase.isLeaving) {
      return;
    }
    const timer = window.setTimeout(() => setPhase({ wasOpen: false, isLeaving: false }), exitMs);
    return () => window.clearTimeout(timer);
  }, [phase.isLeaving, exitMs]);

  return { isMounted: isOpen || phase.isLeaving, isLeaving: phase.isLeaving && !isOpen };
};

import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { HeadFold } from '../headFoldContext';
import type { HeaderReveal } from './headerRevealContext';
import { revealEngine } from './revealEngine';

type Params = {
  readonly regionRef: RefObject<HTMLElement | null>;
  readonly headerRef: RefObject<HTMLElement | null>;
  readonly bodyRef: RefObject<HTMLElement | null>;
  readonly pinnedRef?: RefObject<HTMLElement | null>;
  readonly resetKey: string | null;
  readonly hasLanes?: boolean;
  readonly fold?: HeadFold | null;
};

export const useHeaderReveal = ({
  regionRef,
  headerRef,
  bodyRef,
  pinnedRef,
  resetKey,
  hasLanes = false,
  fold = null,
}: Params): HeaderReveal => {
  const [engine] = useState(() =>
    revealEngine({ regionRef, headerRef, bodyRef, pinnedRef, hasLanes, fold }),
  );
  const seenKeyRef = useRef(resetKey);

  useLayoutEffect(() => engine.attach(), [engine]);

  useLayoutEffect(() => {
    if (resetKey === seenKeyRef.current) {
      return;
    }
    seenKeyRef.current = resetKey;
    engine.reveal.holdAppScroll();
    engine.reset();
  }, [engine, resetKey]);

  return engine.reveal;
};

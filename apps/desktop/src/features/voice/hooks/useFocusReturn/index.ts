import { useEffect, useRef } from 'react';

type Params = {
  readonly target: () => HTMLElement | null;
};

const FALLBACK_SELECTOR = '[data-voice-input]';

const fallbackOf = (): HTMLElement | null => document.querySelector<HTMLElement>(FALLBACK_SELECTOR);

export const useFocusReturn = ({ target }: Params): void => {
  const targetRef = useRef(target);
  targetRef.current = target;

  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    targetRef.current()?.focus();
    return () => {
      const focused = document.activeElement;
      const isFocusElsewhere =
        focused instanceof HTMLElement && focused !== document.body && focused.isConnected;
      if (isFocusElsewhere) {
        return;
      }
      const back =
        before !== null && before.isConnected && before !== document.body ? before : fallbackOf();
      back?.focus();
    };
  }, []);
};

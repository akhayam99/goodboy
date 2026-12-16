import { useEffect, useRef, type FocusEvent } from 'react';

type CardFocus = {
  readonly onFocusCapture: (event: FocusEvent<HTMLElement>) => void;
  readonly onBlurCapture: (event: FocusEvent<HTMLElement>) => void;
};

type LostParams = {
  readonly active: Element | null;
};

const isCardFocusLost = ({ active }: LostParams): boolean =>
  active === null || active === document.body || !active.isConnected;

export const useCardFocusReturn = (): CardFocus => {
  const beforeRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const before = beforeRef.current;
    if (before === null || !isCardFocusLost({ active: document.activeElement })) {
      return;
    }
    beforeRef.current = null;
    if (before.isConnected) {
      before.focus();
    }
  });

  return {
    onFocusCapture: ({ relatedTarget, currentTarget }: FocusEvent<HTMLElement>) => {
      const isFromOutside =
        relatedTarget instanceof HTMLElement && !currentTarget.contains(relatedTarget);
      if (beforeRef.current === null && isFromOutside) {
        beforeRef.current = relatedTarget;
      }
    },
    onBlurCapture: ({ relatedTarget, currentTarget, target }: FocusEvent<HTMLElement>) => {
      const isLeaving =
        relatedTarget === null
          ? target.isConnected
          : relatedTarget instanceof Node && !currentTarget.contains(relatedTarget);
      if (isLeaving) {
        beforeRef.current = null;
      }
    },
  };
};

import { useEffect, useRef } from 'react';

type Params = {
  readonly delayMs: number;
  readonly isHeld: () => boolean;
  readonly onClose: () => void;
  readonly resetKey: string;
};

export const useAutoClose = ({ delayMs, isHeld, onClose, resetKey }: Params): void => {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const heldRef = useRef(isHeld);
  heldRef.current = isHeld;

  useEffect(() => {
    let timer = 0;
    const arm = () => {
      timer = window.setTimeout(() => {
        if (heldRef.current()) {
          arm();
          return;
        }
        closeRef.current();
      }, delayMs);
    };
    arm();
    return () => window.clearTimeout(timer);
  }, [delayMs, resetKey]);
};

import { useEffect, useRef, useState } from 'react';

const PRESS_HOLD_MS = 400;

export type PointerHold = {
  readonly isHeld: boolean;
  readonly handlers: {
    readonly onPointerEnter: () => void;
    readonly onPointerLeave: () => void;
    readonly onPointerDown: () => void;
  };
};

export const usePointerHold = (): PointerHold => {
  const [isOver, setIsOver] = useState(false);
  const [isPressed, setIsPressed] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    },
    [],
  );
  const onPointerDown = () => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
    }
    setIsPressed(true);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      setIsPressed(false);
    }, PRESS_HOLD_MS);
  };
  return {
    isHeld: isOver || isPressed,
    handlers: {
      onPointerEnter: () => setIsOver(true),
      onPointerLeave: () => setIsOver(false),
      onPointerDown,
    },
  };
};

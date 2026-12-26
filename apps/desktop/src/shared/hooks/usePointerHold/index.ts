import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';

const PRESS_HOLD_MS = 400;

export type PointerHold = {
  readonly isHeld: boolean;
  readonly isPressed: boolean;
  readonly over: Element | null;
  readonly release: () => void;
  readonly handlers: {
    readonly ref: (node: HTMLElement | null) => (() => void) | undefined;
    readonly onPointerEnter: (event: Pick<PointerEvent, 'currentTarget'>) => void;
    readonly onPointerLeave: () => void;
    readonly onPointerDown: () => void;
  };
};

export const usePointerHold = (): PointerHold => {
  const [over, setOver] = useState<Element | null>(null);
  const [isPressed, setIsPressed] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const overRef = useRef<Element | null>(null);
  useEffect(
    () => () => {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
    },
    [],
  );
  const leave = useCallback(() => {
    overRef.current = null;
    setOver(null);
  }, []);
  const ref = useCallback(
    (node: HTMLElement | null) => {
      if (node === null) {
        return undefined;
      }
      return () => {
        if (overRef.current === node) {
          leave();
        }
      };
    },
    [leave],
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
    isHeld: over !== null || isPressed,
    isPressed,
    over,
    release: leave,
    handlers: {
      ref,
      onPointerEnter: ({ currentTarget }) => {
        overRef.current = currentTarget;
        setOver(currentTarget);
      },
      onPointerLeave: leave,
      onPointerDown,
    },
  };
};

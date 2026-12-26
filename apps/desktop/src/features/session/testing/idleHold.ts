import type { PointerHold } from '../../../shared/hooks/usePointerHold';

export const IDLE_HOLD: PointerHold = {
  isHeld: false,
  isPressed: false,
  over: null,
  release: () => undefined,
  handlers: {
    ref: () => undefined,
    onPointerEnter: () => undefined,
    onPointerLeave: () => undefined,
    onPointerDown: () => undefined,
  },
};

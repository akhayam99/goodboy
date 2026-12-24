import { TAP_MAX_MS } from './tapOrHoldOf';

export type FnPhase = 'down' | 'up' | 'broken';

type Params = {
  readonly now: () => number;
  readonly onPress: () => void;
  readonly onHoldRelease: () => void;
  readonly onCancel: () => void;
};

type PhaseParams = {
  readonly phase: FnPhase;
};

export type FnGesture = {
  readonly phase: (params: PhaseParams) => void;
  readonly cancel: () => void;
};

export const fnGestureOf = ({ now, onPress, onHoldRelease, onCancel }: Params): FnGesture => {
  let pressedAt: number | null = null;
  const cancel = (): void => {
    if (pressedAt === null) {
      return;
    }
    pressedAt = null;
    onCancel();
  };
  return {
    cancel,
    phase: ({ phase }) => {
      if (phase === 'down') {
        if (pressedAt !== null) {
          return;
        }
        pressedAt = now();
        onPress();
        return;
      }
      if (phase === 'broken') {
        cancel();
        return;
      }
      if (pressedAt === null) {
        return;
      }
      const heldMs = now() - pressedAt;
      if (heldMs < TAP_MAX_MS) {
        cancel();
        return;
      }
      pressedAt = null;
      onHoldRelease();
    },
  };
};

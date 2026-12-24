import { TAP_MAX_MS } from './tapOrHoldOf';

export type FnPhase = 'down' | 'up' | 'broken';

type Params = {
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

export const fnGestureOf = ({ onPress, onHoldRelease, onCancel }: Params): FnGesture => {
  let waiting: ReturnType<typeof setTimeout> | null = null;
  let isPressed = false;
  const stopWaiting = (): void => {
    if (waiting !== null) {
      clearTimeout(waiting);
    }
    waiting = null;
  };
  const cancel = (): void => {
    stopWaiting();
    if (!isPressed) {
      return;
    }
    isPressed = false;
    onCancel();
  };
  return {
    cancel,
    phase: ({ phase }) => {
      if (phase === 'down') {
        if (isPressed || waiting !== null) {
          return;
        }
        waiting = setTimeout(() => {
          waiting = null;
          isPressed = true;
          onPress();
        }, TAP_MAX_MS);
        return;
      }
      if (phase === 'broken') {
        cancel();
        return;
      }
      stopWaiting();
      if (!isPressed) {
        return;
      }
      isPressed = false;
      onHoldRelease();
    },
  };
};

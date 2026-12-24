import { tapOrHoldOf } from './tapOrHoldOf';

export type FnPhase = 'down' | 'up' | 'broken';

type Params = {
  readonly now: () => number;
  readonly onArm: () => void;
  readonly onPress: () => void;
  readonly onNearEnd: () => void;
  readonly onHoldRelease: () => void;
  readonly onDrop: () => void;
  readonly onCancel: () => void;
};

type PhaseParams = {
  readonly phase: FnPhase;
};

export type FnGesture = {
  readonly phase: (params: PhaseParams) => void;
  readonly cancel: () => void;
  readonly reset: () => void;
};

export const fnGestureOf = ({
  now,
  onArm,
  onPress,
  onNearEnd,
  onHoldRelease,
  onDrop,
  onCancel,
}: Params): FnGesture => {
  const gesture = tapOrHoldOf({
    now,
    onArm,
    onPress,
    onNearEnd,
    onHoldRelease,
    onTap: onDrop,
    onDrop,
    onCancel,
  });
  return {
    cancel: gesture.cancel,
    reset: gesture.reset,
    phase: ({ phase }) => {
      if (phase === 'down') {
        gesture.press();
        return;
      }
      if (phase === 'broken') {
        gesture.cancel();
        return;
      }
      gesture.release({ isKeyUp: true });
    },
  };
};

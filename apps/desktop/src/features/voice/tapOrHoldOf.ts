export const TAP_MAX_MS = 333;

type Params = {
  readonly now: () => number;
  readonly onPress: () => void;
  readonly onHoldRelease: () => void;
  readonly onTap: () => void;
};

type ReleaseParams = {
  readonly isKeyUp: boolean;
};

export type TapOrHold = {
  readonly press: () => void;
  readonly release: (params: ReleaseParams) => void;
  readonly reset: () => void;
};

export const tapOrHoldOf = ({ now, onPress, onHoldRelease, onTap }: Params): TapOrHold => {
  let pressedAt: number | null = null;
  return {
    press: () => {
      if (pressedAt !== null) {
        return;
      }
      pressedAt = now();
      onPress();
    },
    release: ({ isKeyUp }) => {
      if (pressedAt === null) {
        return;
      }
      const heldMs = now() - pressedAt;
      pressedAt = null;
      if (isKeyUp && heldMs < TAP_MAX_MS) {
        onTap();
        return;
      }
      onHoldRelease();
    },
    reset: () => {
      pressedAt = null;
    },
  };
};

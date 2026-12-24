export const TAP_MAX_MS = 333;
export const HOLD_WARN_MS = 25_000;
export const HOLD_MAX_MS = 30_000;

type Params = {
  readonly now: () => number;
  readonly onArm: () => void;
  readonly onPress: () => void;
  readonly onNearEnd: () => void;
  readonly onHoldRelease: () => void;
  readonly onTap: () => void;
  readonly onDrop: () => void;
  readonly onCancel: () => void;
};

type ReleaseParams = {
  readonly isKeyUp: boolean;
};

type Press = {
  readonly at: number;
  readonly timers: ReadonlyArray<ReturnType<typeof setTimeout>>;
  isHold: boolean;
};

export type TapOrHold = {
  readonly press: () => void;
  readonly release: (params: ReleaseParams) => void;
  readonly cancel: () => void;
  readonly reset: () => void;
};

export const tapOrHoldOf = ({
  now,
  onArm,
  onPress,
  onNearEnd,
  onHoldRelease,
  onTap,
  onDrop,
  onCancel,
}: Params): TapOrHold => {
  let live: Press | null = null;
  const becomeHold = (): void => {
    if (live === null || live.isHold) {
      return;
    }
    live.isHold = true;
    onPress();
  };
  const end = (): Press | null => {
    const ended = live;
    live = null;
    if (ended !== null) {
      ended.timers.forEach((timer) => clearTimeout(timer));
    }
    return ended;
  };
  const endLongHold = (): void => {
    if (end() !== null) {
      onHoldRelease();
    }
  };
  return {
    press: () => {
      if (live !== null) {
        return;
      }
      live = {
        at: now(),
        timers: [
          setTimeout(becomeHold, TAP_MAX_MS),
          setTimeout(onNearEnd, HOLD_WARN_MS),
          setTimeout(endLongHold, HOLD_MAX_MS),
        ],
        isHold: false,
      };
      onArm();
    },
    release: ({ isKeyUp }) => {
      if (live !== null && now() - live.at >= TAP_MAX_MS) {
        becomeHold();
      }
      const ended = end();
      if (ended === null) {
        return;
      }
      if (ended.isHold) {
        onHoldRelease();
        return;
      }
      if (isKeyUp) {
        onTap();
        return;
      }
      onDrop();
    },
    cancel: () => {
      const ended = end();
      if (ended === null) {
        return;
      }
      if (ended.isHold) {
        onCancel();
        return;
      }
      onDrop();
    },
    reset: () => {
      end();
    },
  };
};

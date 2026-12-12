const MUTE_MS = 150;

let mutedUntil = Number.NEGATIVE_INFINITY;

export const tooltipFocusMute = {
  mute: (): void => {
    mutedUntil = Date.now() + MUTE_MS;
  },
  isMuted: (): boolean => Date.now() < mutedUntil,
};

const TOAST_DURATION_MS = 5000;
const TOAST_ACTION_DURATION_MS = 10000;

type ToastDurationParams = {
  readonly persist: boolean;
  readonly hasAction: boolean;
  readonly durationMs?: number;
};

export const toastDuration = ({
  persist,
  hasAction,
  durationMs,
}: ToastDurationParams): number | null => {
  if (persist) {
    return null;
  }
  if (durationMs !== undefined) {
    return durationMs;
  }
  if (hasAction) {
    return TOAST_ACTION_DURATION_MS;
  }
  return TOAST_DURATION_MS;
};

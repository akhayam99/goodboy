const IDLE_POLL_MS = 200;
const IDLE_MAX_WAIT_MS = 30_000;

type Params = {
  readonly isBusy: () => boolean;
  readonly isCurrent: () => boolean;
};

export const untilVoiceIdle = async ({ isBusy, isCurrent }: Params): Promise<boolean> => {
  const deadline = Date.now() + IDLE_MAX_WAIT_MS;
  while (isBusy()) {
    if (!isCurrent() || Date.now() > deadline) {
      return false;
    }
    await new Promise<void>((resolve) => setTimeout(resolve, IDLE_POLL_MS));
  }
  return isCurrent();
};

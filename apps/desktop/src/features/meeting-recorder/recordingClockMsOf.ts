type Params = {
  readonly elapsedMs: number;
  readonly runningSince: number | null;
  readonly now: number;
};

export const recordingClockMsOf = ({ elapsedMs, runningSince, now }: Params): number => {
  if (runningSince === null) {
    return elapsedMs;
  }
  return elapsedMs + Math.max(0, now - runningSince);
};

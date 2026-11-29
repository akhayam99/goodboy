type Params = {
  readonly endAt: number;
  readonly nextStart: number | null;
};

export const AUTO_STOP_GRACE_MS = 10 * 60_000;

export const autoStopAtOf = ({ endAt, nextStart }: Params): number => {
  const afterGrace = endAt + AUTO_STOP_GRACE_MS;
  if (nextStart === null || nextStart < endAt) {
    return afterGrace;
  }
  return Math.min(afterGrace, nextStart);
};

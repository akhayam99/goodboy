const MINUTE_MS = 60_000;

export const CALL_END_LIMITS = {
  overAfterMs: 10 * MINUTE_MS,
  overWarnMs: MINUTE_MS,
  longAfterMs: 60 * MINUTE_MS,
  isNoLineEndOn: false,
  noLineAfterMs: 20 * MINUTE_MS,
  graceMs: 2 * MINUTE_MS,
  nextCallGraceMs: 30_000,
  asleepGapMs: 5 * MINUTE_MS,
} as const;

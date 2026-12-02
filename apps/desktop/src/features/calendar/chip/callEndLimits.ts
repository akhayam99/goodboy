const MINUTE_MS = 60_000;

export const CALL_END_LIMITS = {
  overAfterMs: 10 * MINUTE_MS,
  overWarnMs: MINUTE_MS,
  stillTalkingMs: 2 * MINUTE_MS,
  longAfterMs: 60 * MINUTE_MS,
  isNoLineEndOn: true,
  noLineAfterMs: 20 * MINUTE_MS,
  graceMs: 2 * MINUTE_MS,
  nextCallGraceMs: 30_000,
  keepGoingMs: 10 * MINUTE_MS,
  asleepGapMs: 5 * MINUTE_MS,
  wakeReadGapMs: 5_000,
} as const;

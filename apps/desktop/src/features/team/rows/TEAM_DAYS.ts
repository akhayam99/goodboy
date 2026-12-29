const DAY_MS = 24 * 60 * 60 * 1000;

export const TEAM_DAYS = {
  quietAfterMs: 7 * DAY_MS,
  forgottenAfterMs: 90 * DAY_MS,
} as const;

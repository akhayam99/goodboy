import type { RunPhase } from './RunPhase';

export const RUN_HOLDS = {
  scouting: 2400,
  found: 1100,
  plan: 6000,
  building: 2800,
  testing: 2300,
  reviewing: 2100,
  ready: null,
  opened: 2600,
  passed: null,
  merged: null,
} as const satisfies Record<RunPhase, number | null>;

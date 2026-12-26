export const RUN_PHASES = [
  'scouting',
  'found',
  'plan',
  'building',
  'testing',
  'reviewing',
  'ready',
  'opened',
  'passed',
  'merged',
] as const;

export type RunPhase = (typeof RUN_PHASES)[number];

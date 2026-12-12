import type { DemoCue } from './directorTypes';

export const WAIT_CAP_MS = 3000;

type Params = {
  readonly cues: ReadonlyArray<DemoCue>;
  readonly maxMs?: number;
};

export const capCues = ({ cues, maxMs = WAIT_CAP_MS }: Params): ReadonlyArray<DemoCue> => {
  const lastMs = Math.max(0, ...cues.map((cue) => cue.atMs));
  if (lastMs <= maxMs) {
    return cues;
  }
  const factor = maxMs / lastMs;
  return cues.map((cue) => ({ ...cue, atMs: Math.round(cue.atMs * factor) }));
};

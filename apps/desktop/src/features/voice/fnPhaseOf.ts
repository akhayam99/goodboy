import type { FnPhase } from './fnGestureOf';

type Params = {
  readonly payload: unknown;
};

export const fnPhaseOf = ({ payload }: Params): FnPhase | null => {
  if (typeof payload !== 'object' || payload === null || !('phase' in payload)) {
    return null;
  }
  const { phase } = payload;
  if (phase === 'down' || phase === 'up' || phase === 'broken') {
    return phase;
  }
  return null;
};
